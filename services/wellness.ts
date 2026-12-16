// Mental wellness check-in: the reflection is built from the answers by fixed rules, not generated.
// The question bank is GeoSick's own (10 everyday-habit questions, 6 asked at random). It is NOT a validated
// screening tool like PHQ-9 or GAD-7, so the result never gives a score, a level of depression or anxiety, or a
// diagnosis. Each answer is ordered from most to least worrying (option 0 to 3); answers 0 and 1 become
// "areas for reflection", each with a matching, evidence-based coping idea.
// Any free text that reaches this function is checked for crisis language first (services/safety.ts).
import { assessRisk, CRISIS_REPLY, SUPPORT_LINE } from './safety';
import type { MentalHealthResult } from '../types';

export interface Question { id: string; text: string; options: string[]; area: string; concern: [string, string]; strategy: { title: string; description: string } }

export const QUESTION_BANK: Question[] = [
  { id: 'q1', text: "What do you usually do when you're feeling mentally drained?", options: ['Push through and keep working', 'Take a short break', 'Disconnect from screens', 'Do something creative or relaxing'],
    area: 'Rest and recovery', concern: ['You tend to push through when you are drained, which can wear you down over time.', 'Short breaks help, and there may be room for deeper rest too.'],
    strategy: { title: 'Plan small recovery breaks', description: 'Try a 5-10 minute break every 90 minutes: stand up, stretch, look out of a window or step outside. Breaks work best before you feel exhausted.' } },
  { id: 'q2', text: 'Which of these best describes your thoughts most days?', options: ['Mostly negative or self-critical', 'Neutral, just going through the motions', 'Positive but with occasional doubts', 'Optimistic and self-encouraging'],
    area: 'Self-talk', concern: ['Many of your thoughts are self-critical at the moment, which can make everything feel heavier.', 'Going through the motions can be a sign of feeling flat or disconnected.'],
    strategy: { title: 'Talk to yourself like a friend', description: 'When you notice a harsh thought, ask what you would say to a friend in the same situation, and write that kinder version down.' } },
  { id: 'q3', text: 'When was the last time you did something just for fun?', options: ['I can’t remember', 'More than a week ago', 'A few days ago', 'Today or yesterday'],
    area: 'Enjoyment', concern: ['It has been a long time since you did something just for fun. Losing interest in enjoyable things is worth paying attention to.', 'Fun has slipped down your list recently.'],
    strategy: { title: 'Schedule one small enjoyable thing', description: 'Put one small, enjoyable activity in your diary this week (music, a walk, a hobby, a call with a friend) and treat it as an appointment.' } },
  { id: 'q4', text: 'How do you handle mistakes or failures?', options: ['I beat myself up over them', 'I avoid thinking about them', 'I reflect and try to learn from them', 'I accept them as part of growth'],
    area: 'Handling setbacks', concern: ['You are hard on yourself after mistakes.', 'Avoiding thoughts about setbacks can keep them weighing on you.'],
    strategy: { title: 'Try a simple setback review', description: 'After a mistake, write three lines: what happened, what was outside your control, and one thing to try next time. Then close the notebook.' } },
  { id: 'q5', text: 'What is your current energy level most of the time?', options: ['Completely exhausted', 'Low and sluggish', 'Manageable but not great', 'Energized and motivated'],
    area: 'Energy', concern: ['You feel exhausted most of the time. Ongoing exhaustion can come from stress, sleep problems or a physical cause, so it is worth mentioning to a doctor.', 'Your energy has been low.'],
    strategy: { title: 'Protect your sleep and move a little', description: 'Keep regular sleep and wake times, avoid screens for the last 30 minutes before bed, and add a short daily walk; gentle movement often lifts energy within a couple of weeks.' } },
  { id: 'q6', text: 'How often do you check in with your emotions or mood?', options: ['Rarely', 'Occasionally', 'Most days', 'Daily and intentionally'],
    area: 'Noticing your feelings', concern: ['You rarely check in with how you feel, so stress can build up unnoticed.', 'You check in with your mood now and then.'],
    strategy: { title: 'A one-minute mood check', description: 'Once a day, pause and name how you feel in one word and rate it from 1 to 10. Noticing patterns is the first step to changing them.' } },
  { id: 'q7', text: 'What’s your relationship with social media like?', options: ['It increases my stress or anxiety', 'I scroll mindlessly out of habit', 'I try to use it in moderation', 'I use it intentionally or rarely'],
    area: 'Screen habits', concern: ['Social media is adding to your stress or anxiety.', 'Scrolling out of habit can eat into rest and sleep.'],
    strategy: { title: 'Set gentle screen limits', description: 'Turn off non-essential notifications, keep your phone out of the bedroom, and mute accounts that leave you feeling worse.' } },
  { id: 'q8', text: 'Which of the following do you do regularly to support your mental health?', options: ['Nothing in particular', 'Exercise or movement', 'Journaling or mindfulness', 'Talking to someone or seeking help'],
    area: 'Self-care habits', concern: ['You do not have a regular habit that supports your mental health yet.', ''],
    strategy: { title: 'Start one small habit', description: 'Pick one: a 10-minute walk, 5 minutes of slow breathing, or writing three things that went okay today. Small and regular beats big and occasional.' } },
  { id: 'q9', text: 'When do you usually notice signs of burnout or emotional fatigue?', options: ['When it’s already too late', 'After feeling off for a while', 'As soon as my routine feels overwhelming', 'I check in regularly and make adjustments'],
    area: 'Early warning signs', concern: ['You tend to notice burnout only once it has hit hard.', 'You notice burnout after feeling off for a while.'],
    strategy: { title: 'Know your early signs', description: 'Write down two or three early signs that you are overloaded (poor sleep, irritability, skipping meals) and one thing you will do when you spot them.' } },
  { id: 'q10', text: 'What kind of support system do you have?', options: ['I feel like I have no one to talk to', 'I have a few people but don’t reach out often', 'I have people I can rely on when needed', 'I have strong, regular support from others'],
    area: 'Support from others', concern: ['You feel you have no one to talk to. Feeling alone makes everything harder, and support is available.', 'You have people around you but rarely reach out.'],
    strategy: { title: 'Reach out to one person', description: 'Send a short message to one person this week, even just to say hello. If there is no one right now, a helpline or a local support group is a good place to start.' } },
];

const byText = new Map(QUESTION_BANK.map(q => [q.text, q]));

/** answers: { question text: chosen option } (the shape the check-in page sends). */
export function reflect(answers: Record<string, string>): MentalHealthResult {
  const free = Object.entries(answers).map(([q, a]) => `${q} ${a}`).join(' ');
  if (assessRisk(free) === 'crisis') {
    return { summary: CRISIS_REPLY, potentialConcerns: [], copingStrategies: [{ title: 'Talk to someone now', description: CRISIS_REPLY }],
      recommendation: 'Please contact a crisis line or your local emergency number now.' };
  }
  const scored = Object.entries(answers).flatMap(([text, answer]) => {
    const q = byText.get(text);
    const idx = q ? q.options.indexOf(answer) : -1;
    return q && idx >= 0 ? [{ q, idx }] : [];
  });
  const flagged = scored.filter(s => s.idx <= 1 && s.q.concern[s.idx]).sort((a, b) => a.idx - b.idx);
  const strong = flagged.filter(s => s.idx === 0);
  const lonely = scored.some(s => s.q.id === 'q10' && s.idx === 0);
  const selfCritical = scored.some(s => s.q.id === 'q2' && s.idx === 0);

  const potentialConcerns = flagged.map(s => ({ name: s.q.area, explanation: s.q.concern[s.idx] }));
  const copingStrategies = (flagged.length ? flagged : scored.filter(s => s.idx === 2)).slice(0, 4).map(s => s.q.strategy);
  if (!copingStrategies.length) copingStrategies.push({ title: 'Keep doing what works', description: 'Your answers suggest healthy habits. Keep making time for rest, people you trust and things you enjoy.' });

  const summary = !flagged.length
    ? 'Thank you for checking in. Your answers suggest you have helpful habits in place right now. Keep looking after the things that keep you well.'
    : strong.length >= 3
      ? `Thank you for being honest. Several of your answers (${strong.map(s => s.q.area.toLowerCase()).join(', ')}) suggest you may be carrying a lot right now. You don't have to work through it alone.`
      : `Thank you for checking in. Most things look manageable, and a few areas (${flagged.map(s => s.q.area.toLowerCase()).join(', ')}) could use a little attention.`;

  const recommendation = strong.length >= 3 || lonely || selfCritical
    ? `It could really help to talk with a doctor, counsellor or someone you trust about how you've been feeling. ${SUPPORT_LINE}`
    : 'If low mood, worry or exhaustion last more than two weeks or start getting in the way of daily life, talking to a doctor or counsellor can help.';

  return { summary, potentialConcerns, copingStrategies, recommendation };
}
