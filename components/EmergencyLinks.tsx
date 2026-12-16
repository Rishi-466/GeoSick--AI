import React from 'react';

// Always visible where people describe symptoms or feelings. Numbers checked in December 2026: 112 (national emergency
// number), 108 (National Health Mission ambulance), 14416 (Tele-MANAS: Press Information Bureau, DGHS).
const Tel: React.FC<{ n: string }> = ({ n }) => <a href={`tel:${n}`} className="font-bold underline">{n}</a>;

export const EmergencyLinks: React.FC = () => (
    <>Emergency in India: call <Tel n="112" />, or <Tel n="108" /> for an ambulance. Mental health support, free, 24/7: Tele-MANAS <Tel n="14416" />. Elsewhere, call your local emergency number.</>
);
