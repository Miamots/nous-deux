// Moteur de suggestions déterministe (section 8 V1.1) + adaptation météo volontaire
import { loadData } from './utils.js';

export function loadGestes() {
  return loadData('gestes');
}

export function filterAndPickGeste(
  gestes,
  { excludedIds = [], childrenContext = null, maxMinutes = 60, energy = null, needs = [] } = {}
) {
  const pool = gestes.filter((g) => g.status !== 'draft');
  // Si toutes les idées ont été écartées, on repart à zéro (sans répéter la dernière).
  if (pool.every((g) => excludedIds.includes(g.id))) {
    const last = excludedIds[excludedIds.length - 1];
    excludedIds.length = 0;
    if (last) excludedIds.push(last);
  }

  let eligible = pool.filter((g) => {
    if (excludedIds.includes(g.id)) return false;
    if (g.timeMax && g.timeMax > maxMinutes) return false;
    if (childrenContext === 'E1' && g.childrenContext === 'E2') return false;
    return true;
  });

  // Si la météo est à plat ou douce, privilégier les gestes doux / courts
  if (energy === 'a_plat' || energy === 'douce') {
    const gentle = eligible.filter((g) => g.energyLevel === 'F' && g.timeMax <= 10);
    if (gentle.length) eligible = gentle;
  }

  // Filtrage léger selon les besoins concrets sélectionnés
  if (needs.includes('un_calin')) {
    const ten = eligible.filter((g) => g.family === 'TEN');
    if (ten.length) eligible = ten;
  } else if (needs.includes('rire_ensemble') || needs.includes('legerete')) {
    const com = eligible.filter((g) => g.family === 'COM');
    if (com.length) eligible = com;
  } else if (needs.includes('du_soutien') || needs.includes('ne_rien_decider') || needs.includes('initiative')) {
    const sou = eligible.filter((g) => g.family === 'SOU');
    if (sou.length) eligible = sou;
  } else if (needs.includes('jaser') || needs.includes('cote_a_cote')) {
    const tem = eligible.filter((g) => g.family === 'TEM');
    if (tem.length) eligible = tem;
  }

  if (!eligible.length) eligible = pool.filter((g) => !excludedIds.includes(g.id));
  if (!eligible.length) return pool[0] || gestes[0];
  return eligible[Math.floor(Math.random() * eligible.length)];
}
