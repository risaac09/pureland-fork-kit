/* PureLand v2. No network calls, no storage, no score.
   To adapt the tool, edit QUESTIONS and CARDS. "Yes" always means settled,
   except in the three setup questions, which only decide what is asked next.
   `rank` orders the gaps: the lowest rank is what the person sees first. */

const CARDS = {
  '1-ask': ['Can I use this?', 'Ask one person about one use of their material.'],
  '2-share': ['What goes into this tool', 'Decide what goes in and what stays out.'],
  '3-credit': ['Who made this', 'Say what people did, what AI did and who answers for it.'],
  '4-agree': ['How we use AI together', 'Set the rules for a team, a class or a family.'],
};

/* A follow-up appears once its setup question is answered yes or not sure. */
const applies = answer => answer === 'yes' || answer === 'unsure';

const QUESTIONS = [
  { id: 'others', part: 'setup', ask: 'Does it include anything from or about other people?',
    help: 'Their messages, voices, photos, stories or details.' },
  { id: 'audience', part: 'setup', ask: 'Will anyone besides you see the result?' },
  { id: 'rules', part: 'setup', ask: 'Is any of it covered by a rule someone else sets?',
    help: 'Work, school, health or client material, anything about children, or knowledge a community holds together.',
    rank: 0, open: ['yes', 'unsure'], card: '1-ask',
    yes: 'Check the rule before you put anything in. Ask the person or group who sets it. One person’s yes may not be enough here.',
    unsure: 'Find out whether a rule applies before you put anything in. Ask whoever gave you the material.' },

  { id: 'know', part: 'consent', ask: 'Do those people know their material goes into this tool?',
    when: a => applies(a.others), rank: 2, card: '1-ask', settled: 'The people involved know.',
    no: 'Tell them. Name the tool and say what goes in.',
    unsure: 'Ask them whether they know. If you have to guess, treat it as no.' },
  { id: 'agreed', part: 'consent', ask: 'Did they say yes to this use?',
    help: 'A yes to a meeting or a recording does not cover putting it into an AI tool.',
    when: a => applies(a.others), rank: 1, card: '1-ask', settled: 'They said yes to this use.',
    no: 'Leave their material out until they say yes to this use.',
    unsure: 'Ask them about this use, and leave their material out until they answer.' },
  { id: 'refuse', part: 'consent', ask: 'Could they say no without it costing them?',
    when: a => applies(a.others), rank: 6, card: '1-ask', settled: 'They can say no at no cost.',
    no: 'Offer another way to take part, then ask again. A yes given under pressure settles little.',
    unsure: 'Ask yourself what would happen to someone who said no. Write the other option into your request.' },

  { id: 'keeps', part: 'sharing', ask: 'Do you know what the tool keeps, and for how long?',
    rank: 4, card: '2-share', settled: 'You know what the tool keeps.',
    no: 'Look up what the tool keeps, on its privacy page or in its settings. Write down what you find.',
    unsure: 'Look up what the tool keeps. If you cannot find it, write that down and share less.' },
  { id: 'trains', part: 'sharing', ask: 'Do you know whether it trains AI on what you put in, and are you fine with that?',
    rank: 3, card: '2-share', settled: 'You know the training setting and accept it.',
    no: 'Find the training setting and choose. If there is no choice, decide what you will stop putting in.',
    unsure: 'Look for a training or “improve the model” setting on your account, then choose.' },
  { id: 'less', part: 'sharing', ask: 'Have you taken out what the tool does not need?',
    help: 'Names, contact details, and the parts that do not help with the task.',
    rank: 5, card: '2-share', settled: 'You put in only what the task needs.',
    no: 'Take out names and details before you paste. Try a summary in your own words.',
    unsure: 'Reread the last thing you put in and mark what the tool did not need.' },

  { id: 'checked', part: 'authorship', ask: 'Does a person check the result and answer for it?',
    rank: 7, card: '3-credit', settled: 'A person checks it and answers for it.',
    no: 'Name the person who checks it. If nobody will answer for it, do not rely on it or send it.',
    unsure: 'Settle who checks it before the next one goes out.' },
  { id: 'told', part: 'authorship', ask: 'Will the people who see it know what AI did?',
    when: a => applies(a.audience), rank: 8, card: '3-credit', settled: 'People who see it will know what AI did.',
    no: 'Add one line that says what AI did.',
    unsure: 'Ask whether they would feel misled to find out later. If so, add one line that says what AI did.' },
  { id: 'credit', part: 'authorship', ask: 'Are the people whose words or ideas are in it credited the way they want?',
    help: 'Some people want to be named. Others want to stay out of it.',
    when: a => applies(a.others) && applies(a.audience), rank: 9, card: '3-credit', settled: 'People are credited the way they want.',
    no: 'Ask each person how they want to be named, or whether they do.',
    unsure: 'Ask each person how they want to be named, or whether they do.' },
];

const ANSWERS = { yes: 'Yes', no: 'No', unsure: 'Not sure' };
const $ = id => document.getElementById(id);
const form = $('check');
const edited = new Set();

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const say = text => { $('status').textContent = ''; setTimeout(() => { $('status').textContent = text; }, 50); };

const answers = () => {
  const a = {};
  for (const q of QUESTIONS) a[q.id] = form.elements[q.id].value;
  return a;
};
const asked = a => QUESTIONS.filter(q => !q.when || q.when(a));

/* Sorts the answers. A skipped question is reported as skipped, never guessed. */
const read = a => {
  const out = { open: [], settled: [], skipped: [] };
  for (const q of asked(a)) {
    const answer = a[q.id];
    if (!answer) out.skipped.push(q);
    else if ((q.open || (q.part === 'setup' ? [] : ['no', 'unsure'])).includes(answer)) out.open.push({ q, text: q[answer] });
    else if (q.settled) out.settled.push(q);
  }
  out.open.sort((x, y) => x.q.rank - y.q.rank);
  return out;
};

const template = id => {
  const what = $('what').value.trim();
  const tool = $('tool').value.trim();
  let text = $('tpl-' + id).textContent.trim() + '\n';
  if (what) text = text.replaceAll('[what I do]', () => what);
  if (tool) text = text.replaceAll('[tool]', () => tool);
  return text;
};
/* Refill the templates, but leave alone any the person has started editing. */
const fill = () => {
  for (const id of Object.keys(CARDS)) if (!edited.has(id)) $('text-' + id).value = template(id);
};

const copy = async (text, button) => {
  let ok = true;
  try { await navigator.clipboard.writeText(text); } catch { ok = false; }
  const label = button.dataset.label ||= button.textContent;
  button.textContent = ok ? 'Copied' : 'Copy failed. Select the text instead.';
  say(button.textContent);
  setTimeout(() => { button.textContent = label; }, 2500);
};

const openCard = id => {
  const card = $('card-' + id);
  card.open = true;
  card.scrollIntoView({ block: 'start' });
  card.querySelector('summary').focus({ preventScroll: true });
};
const cardButton = id => {
  const button = el('button', { type: 'button', className: 'tool-button', textContent: `Open “${CARDS[id][0]}”` });
  button.addEventListener('click', () => openCard(id));
  return el('div', { className: 'tool-actions' }, button);
};
const list = (title, items) => items.length ? [el('h3', { textContent: title }), el('ul', {}, ...items)] : [];

const heading = r => r.open.length ? 'Start here' : r.skipped.length ? 'Not finished yet' : 'No gaps on your answers';
const closing = r => r.open.length
  ? 'Do the first one before you use the tool this way again. Then come back for the next.'
  : r.skipped.length
    ? 'You skipped some questions, so there is no reading of them.'
    : 'This is your own reading and proves nothing to anyone else. Look again when the tool, the people or the audience changes.';

const show = () => {
  const r = read(answers());
  const [first, ...rest] = r.open;
  const body = $('result-body');
  $('h-result').textContent = heading(r);
  body.replaceChildren(
    ...(first ? [el('div', { className: 'first' }, el('p', { textContent: first.text }), cardButton(first.q.card))] : []),
    el('p', { className: 'secondary', textContent: closing(r), style: 'margin-top: 1rem' }),
    ...list('Then', rest.map(({ text }) => el('li', { textContent: text }))),
    ...list('You skipped', r.skipped.map(q => el('li', { textContent: q.ask }))),
    ...list('Settled, by your account', r.settled.map(q => el('li', { textContent: q.settled }))),
  );
};

const asText = () => {
  const r = read(answers());
  const lines = ['# ' + heading(r), ''];
  if ($('what').value.trim()) lines.push('What I do: ' + $('what').value.trim());
  if ($('tool').value.trim()) lines.push('The tool: ' + $('tool').value.trim());
  lines.push('');
  r.open.forEach(({ text }, i) => lines.push(`${i + 1}. ${text}`));
  if (r.skipped.length) lines.push('', 'Skipped:', ...r.skipped.map(q => '- ' + q.ask));
  if (r.settled.length) lines.push('', 'Settled, by my account:', ...r.settled.map(q => '- ' + q.settled));
  lines.push('', closing(r), '', 'I will look again on: [date]');
  return lines.join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
};

const update = () => {
  const visible = new Set(asked(answers()).map(q => q.id));
  for (const q of QUESTIONS) $('q-' + q.id).hidden = !visible.has(q.id);
  $('part-consent').hidden = !visible.has('agreed');
  fill();
  if (!$('result').hidden) show();
};

for (const q of QUESTIONS) {
  const choices = Object.entries(ANSWERS).map(([value, label]) =>
    el('label', {}, el('input', { type: 'radio', name: q.id, value }), el('span', { textContent: label })));
  const field = el('fieldset', { className: 'question', id: 'q-' + q.id }, el('legend', { textContent: q.ask }));
  if (q.help) {
    field.append(el('p', { className: 'small secondary', id: 'help-' + q.id, textContent: q.help }));
    field.setAttribute('aria-describedby', 'help-' + q.id);
  }
  field.append(el('div', { className: 'choices' }, ...choices));
  $('q-' + q.part).append(field);
}

for (const [id, [title, use]] of Object.entries(CARDS)) {
  const text = el('textarea', { id: 'text-' + id, spellcheck: true });
  text.setAttribute('aria-label', title);
  text.addEventListener('input', () => edited.add(id));
  const copyButton = el('button', { type: 'button', className: 'tool-button', textContent: 'Copy' });
  copyButton.addEventListener('click', () => copy(text.value, copyButton));
  const save = el('button', { type: 'button', className: 'tool-button', textContent: 'Download' });
  save.addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([text.value], { type: 'text/markdown' }));
    el('a', { href: url, download: id.slice(2) + '.md' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  $('cards').append(el('details', { className: 'card', id: 'card-' + id },
    el('summary', {}, el('span', {}, el('strong', { textContent: title }), el('span', { className: 'small secondary', textContent: use })), el('span', { className: 'expand' })),
    el('div', { className: 'card-body' }, text, el('div', { className: 'tool-actions' }, copyButton, save))));
}

form.addEventListener('input', update);
form.addEventListener('submit', event => {
  event.preventDefault();
  $('result').hidden = false;
  show();
  $('result').scrollIntoView({ block: 'start' });
  $('result').focus({ preventScroll: true });
});
$('copy-result').addEventListener('click', event => copy(asText(), event.currentTarget));
$('restart').addEventListener('click', () => {
  form.reset();
  edited.clear();
  $('result').hidden = true;
  update();
  scrollTo(0, 0);
  $('what').focus({ preventScroll: true });
});
form.reset(); /* Some browsers restore old answers on reload. */
form.hidden = false;
update();
