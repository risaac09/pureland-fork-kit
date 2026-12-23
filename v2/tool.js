/* PureLand v2. No network calls, no storage, no score.
   To adapt the tool, edit CARDS, EXAMPLES and QUESTIONS. One question asks one
   thing. "Yes" always means settled, except in the setup questions, which mostly
   decide what is asked next. `rank` orders the gaps: the lowest comes first. */

const CARDS = {
  '1-ask': ['Can I use this?', 'Ask one person about one use of their material.'],
  '2-share': ['What goes into this tool', 'Decide what goes in and what stays out.'],
  '3-credit': ['Who made this', 'Say what people did, what AI did and who answers for it.'],
  '4-agree': ['How we use AI together', 'Set the rules for a team, a class or a family.'],
};

const EXAMPLES = [
  'I paste in meeting notes to get a summary',
  'I ask it to draft replies to messages',
  'I upload recordings to get a transcript',
  'I put in photos to edit them',
];

/* A follow-up appears once its setup question is answered yes or not sure. */
const applies = answer => answer === 'yes' || answer === 'unsure';

const QUESTIONS = [
  { id: 'others', part: 'What you use', ask: 'Does it include anything from or about other people?',
    help: 'Their messages, voices, photos, stories or details.' },
  { id: 'audience', part: 'What you use', ask: 'Will anyone besides you see the result?' },
  { id: 'rules', part: 'What you use', ask: 'Is any of it covered by a rule someone else sets?',
    help: 'Work, school, health or client material, anything about children, or knowledge a community holds together.',
    rank: 0, open: ['yes', 'unsure'], card: '1-ask',
    yes: 'Check the rule before you put anything in. Ask the person or group who sets it. One person’s yes may not be enough here.',
    unsure: 'Find out whether a rule applies before you put anything in. Ask whoever gave you the material.' },

  { id: 'agreed', part: 'Consent', ask: 'Did those people say yes to this use?',
    help: 'A yes to a meeting or a recording does not cover putting it into an AI tool.',
    when: a => applies(a.others), rank: 1, card: '1-ask', settled: 'They said yes to this use.',
    no: 'Leave their material out until they say yes to this use.',
    unsure: 'Ask them about this use, and leave their material out until they answer.' },
  { id: 'refuse', part: 'Consent', ask: 'Could they say no without it costing them?',
    help: 'Think about who has more power: a boss, a teacher, a client, a parent.',
    when: a => applies(a.others), rank: 5, card: '1-ask', settled: 'They can say no at no cost.',
    no: 'Offer another way to take part, then ask again.',
    unsure: 'Work out what would happen to someone who said no. Write the other option into your request.' },

  { id: 'trains', part: 'Sharing', ask: 'Do you know whether the tool trains AI on what you put in?',
    help: 'It is often a setting on your account.',
    rank: 2, card: '2-share', settled: 'You know whether it trains on what you put in.',
    no: 'Find out whether the tool trains AI on what you put in. Check your account settings, then its privacy page.',
    unsure: 'Find out whether the tool trains AI on what you put in. Check your account settings, then its privacy page.' },
  { id: 'fine', part: 'Sharing', ask: 'Are you comfortable with what it does there?',
    when: a => a.trains === 'yes', rank: 2, card: '2-share', settled: 'You are comfortable with its training setting.',
    no: 'Change the training setting. If there is no choice, decide what you will stop putting in.',
    unsure: 'Decide what you would not want an AI trained on, and stop putting that in.' },
  { id: 'keeps', part: 'Sharing', ask: 'Do you know how long the tool keeps what you put in?',
    rank: 3, card: '2-share', settled: 'You know how long the tool keeps things.',
    no: 'Look up how long the tool keeps things. If you cannot find it, write that down and share less.',
    unsure: 'Look up how long the tool keeps things. If you cannot find it, write that down and share less.' },
  { id: 'less', part: 'Sharing', ask: 'Do you take out what the tool does not need?',
    help: 'Names, contact details, and the parts that do not help with the task.',
    rank: 4, card: '2-share', settled: 'You put in only what the task needs.',
    no: 'Take out names and details before you paste. Try a summary in your own words.',
    unsure: 'Reread the last thing you put in and mark what the tool did not need.' },

  { id: 'answers', part: 'Authorship', ask: 'Does a person answer for the result?',
    help: 'Someone who has checked it and would own a mistake in it.',
    rank: 6, card: '3-credit', settled: 'A person answers for the result.',
    no: 'Name the person who checks it. If nobody will answer for it, do not rely on it or send it.',
    unsure: 'Settle who checks it before the next one goes out.' },
  { id: 'told', part: 'Authorship', ask: 'Will the people who see it know what AI did?',
    when: a => applies(a.audience), rank: 7, card: '3-credit', settled: 'People who see it will know what AI did.',
    no: 'Add one line that says what AI did.',
    unsure: 'Ask whether they would feel misled to find out later. If so, add one line that says what AI did.' },
  { id: 'credit', part: 'Authorship', ask: 'Are the people whose words or ideas are in it credited the way they want?',
    help: 'Some people want to be named. Others want to stay out of it.',
    when: a => applies(a.others) && applies(a.audience), rank: 8, card: '3-credit', settled: 'People are credited the way they want.',
    no: 'Ask each person how they want to be named, or whether they do.',
    unsure: 'Ask each person how they want to be named, or whether they do.' },
];

const ANSWERS = { yes: 'Yes', no: 'No', unsure: 'Not sure' };
const $ = id => document.getElementById(id);
const edited = new Set();
let given = {};

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const button = (textContent, onclick, className = 'tool-button') => el('button', { type: 'button', textContent, onclick, className });
const say = text => { $('status').textContent = ''; setTimeout(() => { $('status').textContent = text; }, 50); };
const asked = () => QUESTIONS.filter(q => !q.when || q.when(given));

/* Gaps, lowest rank first. Answers to questions that no longer apply are ignored. */
const gaps = () => asked()
  .filter(q => (q.open || (q.settled ? ['no', 'unsure'] : [])).includes(given[q.id]))
  .sort((x, y) => x.rank - y.rank)
  .map(q => ({ q, text: q[given[q.id]] }));
const settled = () => asked().filter(q => q.settled && given[q.id] === 'yes');

/* One screen at a time. The browser's own back button moves through the
   questions, and history holds the name of a screen, never an answer. */
const go = step => { history.pushState({ step }, ''); render(step); };
const next = () => go(asked().find(q => !given[q.id])?.id ?? 'result');
const render = (step, focus = true) => {
  const list = asked();
  const q = list.find(x => x.id === step);
  if (!q && (step !== 'result' || list.some(x => !given[x.id]))) step = 'intro';
  $('intro').hidden = step !== 'intro';
  $('question').hidden = !q;
  $('result').hidden = step !== 'result';
  $('templates').hidden = Boolean(q);
  if (q) {
    $('where').textContent = `${q.part} / Question ${list.indexOf(q) + 1}`;
    $('ask').textContent = q.ask;
    $('help').textContent = q.help ?? '';
    $('choices').replaceChildren(...Object.entries(ANSWERS).map(([value, label]) => {
      const choice = button(label, () => { given[q.id] = value; next(); }, '');
      choice.setAttribute('aria-pressed', given[q.id] === value);
      return choice;
    }));
  }
  if (step === 'result') showResult();
  fill();
  if (focus) {
    scrollTo(0, 0);
    document.querySelector('main > section:not([hidden]) h1').focus({ preventScroll: true });
  }
};

const heading = open => open.length ? 'Do this first' : 'No gaps on your answers';
const CLEAR = 'This is your own reading and proves nothing to anyone else. Look again when the tool, the people or the audience changes.';

const cardLink = id => button(`Open “${CARDS[id][0]}”`, () => {
  const card = $('card-' + id);
  card.open = true;
  card.scrollIntoView({ block: 'start' });
  card.querySelector('summary').focus({ preventScroll: true });
});
const list = (title, items) => items.length ? [el('h2', { textContent: title }), el('ul', {}, ...items)] : [];

const showResult = () => {
  const open = gaps();
  const [first, ...rest] = open;
  $('h-result').textContent = heading(open);
  $('result-body').replaceChildren(
    first
      ? el('div', { className: 'first' }, el('p', { textContent: first.text }), el('div', { className: 'tool-actions' }, cardLink(first.q.card)))
      : el('p', { textContent: CLEAR }),
    ...list('Then', rest.map(({ text }) => el('li', { textContent: text }))),
    ...list('Settled, by your account', settled().map(q => el('li', { textContent: q.settled }))),
    el('details', { className: 'card' },
      el('summary', {}, el('strong', { textContent: 'Your answers' }), el('span', { className: 'expand' })),
      el('ul', {}, ...asked().map(q => {
        const change = button('Change', () => go(q.id), 'tool-link');
        change.setAttribute('aria-label', 'Change: ' + q.ask);
        return el('li', { className: 'answer' }, el('span', {}, q.ask + ' ', el('strong', { textContent: ANSWERS[given[q.id]] })), change);
      }))),
  );
};

const asText = () => {
  const open = gaps();
  const what = $('what').value.trim();
  const tool = $('tool').value.trim();
  const done = settled();
  return [
    heading(open), '',
    ...(what ? ['What I do: ' + what] : []), ...(tool ? ['The tool: ' + tool] : []), ...(what || tool ? [''] : []),
    ...(open.length ? open.map(({ text }, i) => `${i + 1}. ${text}`) : [CLEAR]),
    ...(done.length ? ['', 'Settled, by my account:', ...done.map(q => '- ' + q.settled)] : []),
    '', 'I will look again on: [date]', '',
  ].join('\n');
};

/* Each template file holds a note on its use, a rule, then the text to send. */
const template = id => {
  let text = $('tpl-' + id).textContent.split('\n---\n')[1].trim() + '\n';
  for (const [blank, field] of [['[what I do]', 'what'], ['[tool]', 'tool']]) {
    const value = $(field).value.trim();
    if (value) text = text.replaceAll(blank, () => value);
  }
  return text;
};
const blanks = id => {
  const n = ($('text-' + id).value.match(/\[[^\]\n]+\]/g) ?? []).length;
  return n === 0 ? 'No blanks left.' : n === 1 ? '1 blank left to fill in.' : `${n} blanks left to fill in.`;
};
const count = id => { $('blanks-' + id).textContent = blanks(id); };
/* Refill the templates, but leave alone any the person has started editing. */
const fill = () => {
  for (const id of Object.keys(CARDS)) {
    if (!edited.has(id)) $('text-' + id).value = template(id);
    count(id);
  }
};

const copy = async (text, control, note = '') => {
  let message = 'Copied';
  try { await navigator.clipboard.writeText(text); } catch { message = 'Copy failed. Select the text instead.'; note = ''; }
  const label = control.dataset.label ||= control.textContent;
  control.textContent = message;
  say(`${message}. ${note}`);
  setTimeout(() => { control.textContent = label; }, 2500);
};

for (const text of EXAMPLES) $('examples').append(button(text, () => { $('what').value = text; fill(); $('what').focus(); }));

for (const [id, [title, use]] of Object.entries(CARDS)) {
  const text = el('textarea', { id: 'text-' + id, oninput: () => { edited.add(id); count(id); } });
  text.setAttribute('aria-label', title);
  text.setAttribute('aria-describedby', 'blanks-' + id);
  const copyButton = button('Copy', () => copy(text.value, copyButton, blanks(id)));
  const save = button('Download', () => {
    const url = URL.createObjectURL(new Blob([text.value], { type: 'text/plain' }));
    el('a', { href: url, download: id.slice(2) + '.txt' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  $('cards').append(el('details', { className: 'card', id: 'card-' + id },
    el('summary', {}, el('span', {}, el('strong', { textContent: title }), el('span', { className: 'small secondary', textContent: use })), el('span', { className: 'expand' })),
    el('div', { className: 'card-body' }, text, el('p', { className: 'small secondary blanks', id: 'blanks-' + id }), el('div', { className: 'tool-actions' }, copyButton, save))));
}

$('start').addEventListener('input', fill);
$('start').addEventListener('submit', event => { event.preventDefault(); next(); });
$('back').addEventListener('click', () => history.back());
$('copy-result').addEventListener('click', event => copy(asText(), event.currentTarget));
$('restart').addEventListener('click', () => { given = {}; edited.clear(); $('start').reset(); go('intro'); });
addEventListener('popstate', event => { if (event.state?.step) render(event.state.step); });

$('start').reset(); /* Some browsers restore old text on reload. */
$('start').hidden = false;
history.replaceState({ step: 'intro' }, '');
render('intro', false);
