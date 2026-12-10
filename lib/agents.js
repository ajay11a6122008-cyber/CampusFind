export async function logAgent(db, itemId, matchId, agentName, status, details = {}) {
  try {
    await db.query('INSERT INTO agent_runs(item_id,match_id,agent_name,status,details) VALUES($1,$2,$3,$4,$5::jsonb)', [itemId || null, matchId || null, agentName, status, JSON.stringify(details)]);
  } catch (_) {}
}

const words = value => new Set(String(value || '').toLowerCase().match(/[a-z0-9]{3,}/g) || []);
export function textSimilarity(a, b) {
  const x = words(a), y = words(b);
  if (!x.size || !y.size) return 0;
  let shared = 0;
  for (const w of x) if (y.has(w)) shared++;
  return Math.round(100 * shared / new Set([...x, ...y]).size);
}

export function scoreCandidate(a, b) {
  const same = (x,y) => !!x && !!y && String(x).trim().toLowerCase() === String(y).trim().toLowerCase();
  const contains = (x,y) => !!x && !!y && (String(x).toLowerCase().includes(String(y).toLowerCase()) || String(y).toLowerCase().includes(String(x).toLowerCase()));
  const category = same(a.category,b.category) ? 100 : 0;
  const description = textSimilarity(a.description,b.description);
  const colorPoints = same(a.color,b.color)?60:(contains(a.color,b.color)?35:0);
  const brandPoints = same(a.brand,b.brand)?40:(contains(a.brand,b.brand)?20:0);
  const colorBrand = colorPoints + brandPoints;
  const location = same(a.location,b.location) ? 100 : contains(a.location,b.location) ? 75 : textSimilarity(a.location,b.location);
  const days = Math.abs((new Date(a.event_date).getTime()-new Date(b.event_date).getTime())/86400000);
  const time = !Number.isFinite(days) ? 0 : days <= 1 ? 100 : days <= 7 ? 75 : days <= 30 ? 45 : 10;
  const visualText = [a.image_analysis?.visual_description,a.image_analysis?.distinctive_visual_features,a.image_analysis?.item_type].filter(Boolean).join(' ');
  const otherVisualText = [b.image_analysis?.visual_description,b.image_analysis?.distinctive_visual_features,b.image_analysis?.item_type].filter(Boolean).join(' ');
  const visualAvailable = Boolean(visualText && otherVisualText);
  const visual = visualAvailable ? textSimilarity(visualText,otherVisualText) : 0;
  const weighted = visual*.30 + description*.25 + category*.15 + colorBrand*.10 + location*.10 + time*.10;
  const score = Math.max(0,Math.min(100,Math.round(weighted / (visualAvailable ? 1 : .70))));
  return { score, factors: { image: visual, description, category, color_brand: colorBrand, location, time, weights: { image:30,description:25,category:15,color_brand:10,location:10,time:10 } } };
}

export async function imageIntelligenceAgent(ai, file) {
  const prompt = 'Analyse this lost-and-found object photo. Do NOT use facial recognition. Do NOT read, transcribe, infer, or return personal information from ID cards, screens, labels, QR codes, barcodes, documents, or serial numbers. Return only generic object-level properties as JSON: item_type, category, primary_colour, visible_brand_if_unambiguous, material, visual_description, distinctive_visual_features. Ignore people and sensitive text. Never claim the image proves ownership.';
  try {
    const r = await ai.generateText({ purpose: 'lost-found-image-intelligence', maxTokens: 450, messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image', image: file.buffer, mimeType: file.contentType }] }] });
    if (r.finishReason === 'length') throw new Error('AI image description was truncated.');
    const raw = String(r.text || '').replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
    const start = raw.indexOf('{'), end = raw.lastIndexOf('}');
    if (start < 0 || end <= start) throw new Error('AI returned no structured image description.');
    const parsed = JSON.parse(raw.slice(start,end+1));
    const allowed = ['item_type','category','primary_colour','visible_brand_if_unambiguous','material','visual_description','distinctive_visual_features'];
    const safe = {};
    for (const k of allowed) if (typeof parsed[k] === 'string') safe[k] = parsed[k].slice(0,500);
    return { status: 'complete', analysis: safe };
  } catch (e) {
    const message = String(e?.message || e);
    const setup = /412|no .*API key|setup_required|credit/i.test(message);
    return { status: setup ? 'setup_required' : 'unavailable', analysis: {}, message: setup ? 'Connect an AI provider in Hatchable Setup to enable image recognition.' : 'Image uploaded; AI image analysis could not complete.' };
  }
}

export async function ownershipQuestionsAgent(ai, item) {
  const fallback = ['Describe one distinctive feature that was not included in the public description.','What is a small mark, accessory, or detail that only the owner is likely to know?','Describe when or where you last remember having this item.'];
  try {
    const r = await ai.generateText({ purpose: 'lost-found-ownership-questions', maxTokens: 250, prompt: `Create three concise ownership-verification question templates for this item. Do not infer, invent, disclose, or hint at any private answer. Ask the claimant to supply details independently. Item category: ${String(item.category||'other').slice(0,80)}. Item type: ${String(item.item_name||'item').slice(0,100)}. Do not mention a specific colour, sticker, mark, contents, brand, number, or location unless it appears in the public item name. Return only a JSON array of exactly three neutral questions.` });
    const raw=String(r.text||''); const start=raw.indexOf('['),end=raw.lastIndexOf(']');
    if(start<0||end<=start) return {questions:fallback,status:'fallback'};
    const q=JSON.parse(raw.slice(start,end+1));
    const generated=Array.isArray(q)?q.filter(x=>typeof x==='string'&&x.trim()).slice(0,3).map(x=>x.trim().slice(0,220)):[];
    const questions=generated.length===3?generated:generated.concat(fallback).slice(0,3);
    return {questions,status:generated.length===3?'complete':'fallback'};
  } catch (_) { return {questions:fallback,status:'fallback'}; }
}
