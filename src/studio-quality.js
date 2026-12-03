// Qualification of a static candidate. The original structural audit still runs separately.
export const reportFormat = 'web-studio-review-1';
export const gates = Object.freeze({
  brief: ['brief'],
  strategy: ['benchmark', 'decision'],
  design: ['art-review', 'render'],
  writing: ['text-review', 'facts'],
  experience: ['journey-test'],
  accessibility: ['accessibility-test'],
  engineering: ['executed-test'],
  discoverability: ['seo-test', 'performance-test'],
  security: ['security-test'],
  rights_cost: ['rights', 'cost'],
  operation: ['version-test'],
});

export const isDigest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
export const isRole = value => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9-]{1,61}$/.test(value);
export const nonBlank = (value, min, max) => typeof value === 'string' &&
  value.length <= max && value.trim().length >= min;

const isEvidence = evidence => evidence &&
  nonBlank(evidence.kind, 3, 32) &&
  nonBlank(evidence.ref, 5, 200) &&
  nonBlank(evidence.observation, 12, 600) &&
  isDigest(evidence.sha256);

function inspectDesign(items, pages, issues) {
  const renderings = items.filter(item => item.kind === 'render');
  for (const page of pages) {
    const mobile = renderings.some(item => item.page === page &&
      Number.isInteger(item.width) && item.width >= 320 && item.width <= 430);
    const desktop = renderings.some(item => item.page === page &&
      Number.isInteger(item.width) && item.width >= 1024);
    if (!mobile || !desktop) issues.push('design: aperçu mobile et bureau requis pour ' + page);
  }
}

function validResearch(entry) {
  if (!entry || !nonBlank(entry.decision, 16, 500) || !Array.isArray(entry.sources) ||
      entry.sources.length < 1 || entry.sources.length > 6) return false;
  return entry.sources.every(source => {
    if (!source || !nonBlank(source.url, 12, 500) ||
        typeof source.checked !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(source.checked) ||
        !nonBlank(source.version, 1, 100)) return false;
    try {
      const url = new URL(source.url);
      const date = new Date(source.checked);
      return url.protocol === 'https:' && url.hostname.includes('.') && !url.username && !url.password &&
        date.toISOString().slice(0, 10) === source.checked;
    } catch {
      return false;
    }
  });
}

export function qualify(report, candidateHash, pages) {
  const issues = [];
  if (!report || report.format !== reportFormat || !isDigest(candidateHash) ||
      report.candidate_sha256 !== candidateHash) {
    return ['le dossier ne correspond pas à cette version'];
  }
  if (report.state !== 'reviewed') issues.push('candidat refusé, incomplet ou sans revue');
  if (!report.checks || typeof report.checks !== 'object' || Array.isArray(report.checks)) {
    return [...issues, 'registre des audits manquant'];
  }
  const participants = new Set();
  for (const [gate, kinds] of Object.entries(gates)) {
    const check = report.checks[gate];
    if (!check || check.status !== 'pass') {
      issues.push(gate + ': contrôle requis et réussi');
      continue;
    }
    if (!isRole(check.author) || !isRole(check.reviewer) || check.author === check.reviewer ||
        !nonBlank(check.finding, 16, 750)) {
      issues.push(gate + ': constat motivé et angles de production et de revue distincts requis');
    } else {
      participants.add(check.author);
      participants.add(check.reviewer);
    }
    const evidence = check.evidence;
    if (!Array.isArray(evidence) || evidence.length > 32 || !evidence.every(isEvidence)) {
      issues.push(gate + ': preuves identifiées et empreintes requises');
      continue;
    }
    for (const kind of kinds) {
      if (!evidence.some(item => item.kind === kind)) issues.push(gate + ': preuve ' + kind + ' requise');
    }
    if (gate === 'design') inspectDesign(evidence, pages, issues);
  }
  for (const participant of participants) {
    if (!validResearch(report.research?.[participant])) issues.push(participant + ': décision et recherche documentées requises');
  }
  return issues;
}
