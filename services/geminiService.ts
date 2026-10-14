
import { GoogleGenAI, Type, GenerateContentResponse, GenerateImagesResponse } from "@google/genai";
import type { AnalysisResult, LocationAnalysisResult, Facility, PrescriptionAnalysisResult, HealthForecast, MentalHealthResult, SymptomAnalysisResult, Page, BotCommandResponse, Alert, AlertSource, CityHealthSnapshot } from '../types';
import * as cache from './cacheService';

let aiInstance: GoogleGenAI | null = null;
function getAI(): GoogleGenAI {
    const apiKey = (typeof process !== 'undefined' && (process.env?.API_KEY || process.env?.GEMINI_API_KEY)) || '';
    if (!apiKey || apiKey === 'PLACEHOLDER_API_KEY') {
        throw new Error("Gemini API key is not configured. Please configure your GEMINI_API_KEY in settings.");
    }
    if (!aiInstance) {
        aiInstance = new GoogleGenAI({ apiKey });
    }
    return aiInstance;
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Robust wrapper with exponential backoff to handle 429/500 errors.
 */
async function callGeminiWithRetry<T>(
    apiCall: () => Promise<T>,
    maxRetries: number = 4,
    initialDelay: number = 2000
): Promise<T> {
    let attempt = 0;
    while (attempt < maxRetries) {
        try {
            return await apiCall();
        } catch (error: any) {
            const errStr = error.toString();
            const isRetryable = errStr.includes('429') || errStr.includes('RESOURCE_EXHAUSTED') || errStr.includes('500') || errStr.includes('503');

            if (isRetryable && attempt < maxRetries - 1) {
                const delay = initialDelay * Math.pow(2, attempt);
                console.warn(`Gemini Quota/Error hit. Retrying in ${delay}ms... (Attempt ${attempt + 1}/${maxRetries})`);
                await sleep(delay);
                attempt++;
            } else {
                throw error;
            }
        }
    }
    throw new Error('Exceeded maximum retries for Gemini API.');
}

const locationAnalysisSchema = {
    type: Type.OBJECT,
    properties: {
        locationName: { type: Type.STRING },
        hazards: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    hazard: { type: Type.STRING },
                    description: { type: Type.STRING }
                },
                required: ["hazard", "description"]
            }
        },
        diseases: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    name: { type: Type.STRING },
                    cause: { type: Type.STRING },
                    precautions: { type: Type.ARRAY, items: { type: Type.STRING } }
                },
                required: ["name", "cause", "precautions"]
            }
        },
        summary: { type: Type.STRING }
    },
    required: ["locationName", "hazards", "diseases", "summary"]
};

const healthForecastSchema = {
    type: Type.OBJECT,
    properties: {
        locationName: { type: Type.STRING },
        summary: { type: Type.STRING },
        riskFactors: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    name: { type: Type.STRING },
                    level: { type: Type.STRING, enum: ['Low', 'Moderate', 'High', 'Very High'] },
                    description: { type: Type.STRING }
                },
                required: ["name", "level", "description"]
            }
        },
        recommendations: { type: Type.ARRAY, items: { type: Type.STRING } }
    },
    required: ["locationName", "summary", "riskFactors", "recommendations"]
};

export const analyzeLocationByCoordinates = async (lat: number, lng: number, language: string, knownLocationName?: string): Promise<{ analysis: LocationAnalysisResult, imageUrl: string | null }> => {
    const cacheKey = `loc_v3_${lat.toFixed(4)}_${lng.toFixed(4)}_${language}`;
    const cached = cache.get<{ analysis: LocationAnalysisResult, imageUrl: string | null }>(cacheKey);
    if (cached) return cached;

    const contents = `Perform a forensic environmental health analysis for coordinates: latitude ${lat}, longitude ${lng}. 
    Location Context: ${knownLocationName || 'Unnamed area'}.
    Identify specific local hazards: water quality issues, industrial air pollutants, vector-borne disease clusters (e.g. Dengue, Malaria), and terrain risks.
    Provide actionable precautions in ${language}. Return JSON.`;

    const [analysisResult, imageResult] = await Promise.allSettled([
        callGeminiWithRetry<GenerateContentResponse>(() => getAI().models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: contents,
            config: { responseMimeType: "application/json", responseSchema: locationAnalysisSchema }
        })),
        callGeminiWithRetry<GenerateImagesResponse>(() => getAI().models.generateImages({
            model: 'imagen-4.0-generate-001',
            prompt: `A high-resolution, photorealistic satellite view of latitude ${lat}, longitude ${lng}. Accurate representation of local vegetation, urban sprawl, and geographic terrain. No text overlay.`,
            config: { numberOfImages: 1, outputMimeType: 'image/jpeg', aspectRatio: '16:9' }
        }))
    ]);

    if (analysisResult.status === 'rejected') throw new Error("Location analysis failed due to quota or API error.");

    const analysis = JSON.parse(analysisResult.value.text);
    let imageUrl: string | null = null;
    if (imageResult.status === 'fulfilled' && imageResult.value.generatedImages?.length) {
        imageUrl = `data:image/jpeg;base64,${imageResult.value.generatedImages[0].image.imageBytes}`;
    }
    
    const result = { analysis, imageUrl };
    cache.set(cacheKey, result, 30);
    return result;
};

export const analyzeImage = async (base64ImageData: string, language: string): Promise<AnalysisResult> => {
    const prompt = `You are an Expert Forensic Environmental Health Analyst. 
    Analyze this image with extreme scrutiny for health risks.
    1. INDOOR RISKS: Look for signs of dampness/mold, poor ventilation (dust on vents), poor ergonomics, or indicators of lead paint/asbestos if applicable.
    2. OUTDOOR RISKS: Identify stagnant water (mosquito breeding), industrial smog/haze, waste mismanagement, or hazardous construction.
    3. CORRELATION: Map every identified hazard to specific environmental diseases (e.g., Dengue, Asthma, Cholera, Dermatitis).
    4. Provide detailed, specific preventive measures.
    The tone must be clinical and comprehensive. Response Language: ${language}. Return JSON.`;

    const response = await callGeminiWithRetry<GenerateContentResponse>(() => getAI().models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: { parts: [{ inlineData: { mimeType: 'image/jpeg', data: base64ImageData } }, { text: prompt }] },
        config: { responseMimeType: "application/json", responseSchema: locationAnalysisSchema }
    }));

    return JSON.parse(response.text);
};

const facilitiesSchema = {
    type: Type.ARRAY,
    items: {
        type: Type.OBJECT,
        properties: {
            name: { type: Type.STRING },
            type: { type: Type.STRING, enum: ['Hospital', 'Clinic', 'Pharmacy'] },
            lat: { type: Type.NUMBER },
            lng: { type: Type.NUMBER }
        },
        required: ["name", "type", "lat", "lng"]
    }
};

export const findFacilitiesByCoordinates = async (coords: { lat: number; lng: number }): Promise<Omit<Facility, 'distance'>[]> => {
    const cacheKey = `hospitals_v3_${coords.lat.toFixed(4)}_${coords.lng.toFixed(4)}`;
    const cached = cache.get<Omit<Facility, 'distance'>[]>(cacheKey);
    if (cached) return cached;

    // Pass 1: Search for real-world places using Google Maps Grounding
    const searchResponse = await callGeminiWithRetry<GenerateContentResponse>(() => getAI().models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `List the names and addresses of the 10 closest hospitals, clinics, and pharmacies to GPS coordinates ${coords.lat}, ${coords.lng}. Use Google Maps search.`,
        config: { tools: [{ googleMaps: {} }] }
    }));

    // Pass 2: Extract pin-point accurate GPS coordinates for those specific results
    const structureResponse = await callGeminiWithRetry<GenerateContentResponse>(() => getAI().models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Based on the following medical facilities found: "${searchResponse.text}", extract them into a JSON array. 
        CRITICAL: For each facility, search Google Maps to find their EXACT Latitude and Longitude. Mapping accuracy must be pin-point.`,
        config: { 
            tools: [{ googleMaps: {} }],
            responseMimeType: "application/json", 
            responseSchema: facilitiesSchema 
        }
    }));

    try {
        const results = JSON.parse(structureResponse.text);
        cache.set(cacheKey, results, 60);
        return results;
    } catch {
        return [];
    }
};

export const analyzePrescription = async (base64ImageData: string, language: string): Promise<PrescriptionAnalysisResult> => {
    const response = await callGeminiWithRetry<GenerateContentResponse>(() => getAI().models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: { parts: [{ inlineData: { mimeType: 'image/jpeg', data: base64ImageData } }, { text: `Act as a clinical pharmacist. Extract data in ${language}. JSON format.` }] },
        config: { responseMimeType: "application/json" }
    }));
    return JSON.parse(response.text);
};

export const getBotCommand = async (prompt: string, language: string, availablePages: Page[]): Promise<BotCommandResponse> => {
    const response = await callGeminiWithRetry<GenerateContentResponse>(() => getAI().models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `GeoSick Assistant. User: "${prompt}". Lang: ${language}. Pages: ${availablePages.join(', ')}. JSON output.`,
        config: { responseMimeType: "application/json" }
    }));
    return JSON.parse(response.text);
};

export const geocodeLocation = async (query: string): Promise<{ lat: number, lng: number, foundLocationName: string }> => {
    const response = await callGeminiWithRetry<GenerateContentResponse>(() => getAI().models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Find precise coordinates for: "${query}". JSON: {lat: number, lng: number, foundLocationName: string}`,
        config: { responseMimeType: "application/json" }
    }));
    return JSON.parse(response.text);
};

export const getHealthForecast = async (coords: { lat: number; lng: number }, language: string): Promise<HealthForecast> => {
    const response = await callGeminiWithRetry<GenerateContentResponse>(() => getAI().models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Generate localized environmental health briefing for GPS ${coords.lat}, ${coords.lng} in ${language}. Analyze Air Quality, UV, and Pollen. JSON format.`,
        config: { 
            responseMimeType: "application/json",
            responseSchema: healthForecastSchema
        }
    }));
    return JSON.parse(response.text);
};

export const analyzeMentalHealth = async (answers: Record<string, string>, language: string): Promise<MentalHealthResult> => {
    const response = await callGeminiWithRetry<GenerateContentResponse>(() => getAI().models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Wellness analysis. Responses: ${JSON.stringify(answers)}. Lang: ${language}. JSON output.`,
        config: { responseMimeType: "application/json" }
    }));
    return JSON.parse(response.text);
};

export const analyzeSymptoms = async (symptoms: string, language: string): Promise<SymptomAnalysisResult> => {
    const response = await callGeminiWithRetry<GenerateContentResponse>(() => getAI().models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Triage symptoms: "${symptoms}". Lang: ${language}. JSON output. Caution-first.`,
        config: { responseMimeType: "application/json" }
    }));
    return JSON.parse(response.text);
};

export const getLiveHealthAlerts = async (forceRefresh: boolean = false): Promise<Alert[]> => {
    const cacheKey = 'global_alerts_v3';
    if (!forceRefresh) {
        const cached = cache.get<Alert[]>(cacheKey);
        if (cached) return cached;
    }

    const response = await callGeminiWithRetry<GenerateContentResponse>(() => getAI().models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: "Find 8 critical global health alerts from news sources today. Use Google Search.",
        config: { tools: [{ googleSearch: {} }] }
    }));
    
    const structure = await callGeminiWithRetry<GenerateContentResponse>(() => getAI().models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Format this info into a JSON Alert array: ${response.text}`,
        config: { responseMimeType: "application/json" }
    }));

    const result = JSON.parse(structure.text);
    cache.set(cacheKey, result, 15);
    return result;
};

export const getLocalHealthAlerts = async (lat: number, lng: number, forceRefresh: boolean = false): Promise<Alert[]> => {
    const cacheKey = `local_alerts_v3_${lat.toFixed(2)}_${lng.toFixed(2)}`;
    if (!forceRefresh) {
        const cached = cache.get<Alert[]>(cacheKey);
        if (cached) return cached;
    }

    const response = await callGeminiWithRetry<GenerateContentResponse>(() => getAI().models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Search for hyper-local health warnings within 100km of GPS ${lat}, ${lng}.`,
        config: { tools: [{ googleSearch: {} }] }
    }));
    
    const structure = await callGeminiWithRetry<GenerateContentResponse>(() => getAI().models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Format this into a JSON Alert array: ${response.text}`,
        config: { responseMimeType: "application/json" }
    }));

    const result = JSON.parse(structure.text);
    cache.set(cacheKey, result, 15);
    return result;
};

export const getCityHealthSnapshot = async (cityName: string, country: string, language: string): Promise<CityHealthSnapshot> => {
    const cacheKey = `city_snapshot_v3_${cityName}_${language}`;
    const cached = cache.get<CityHealthSnapshot>(cacheKey);
    if (cached) return cached;

    const response = await callGeminiWithRetry<GenerateContentResponse>(() => getAI().models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Detailed public health report for ${cityName}, ${country} in ${language}. Use current news.`,
        config: { tools: [{ googleSearch: {} }] }
    }));
    
    const structure = await callGeminiWithRetry<GenerateContentResponse>(() => getAI().models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Format this into a CityHealthSnapshot JSON object: ${response.text}`,
        config: { responseMimeType: "application/json" }
    }));

    const result = JSON.parse(structure.text);
    cache.set(cacheKey, result, 60);
    return result;
};
