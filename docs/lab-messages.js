import { formatMessageDetailed } from './vendor/intl/index.js';

/**
 * The Lab's message demo: real app messages whose inserted values take the
 * right Uyghur suffix, via @uyghurcommunity/intl (vendored under docs/vendor).
 */
export const messageExamples = Object.freeze([
  { id: 'saved', label: 'ساقلاش', source: '{folder, noun, dative} ساقلاندى' },
  { id: 'unread', label: 'سان', source: '{count, plural, =0 {يېڭى ئۇچۇر يوق} other {# يېڭى ئۇچۇر}}' },
  { id: 'more', label: 'ساندىن كېيىنكى قوشۇمچە', source: '{count, noun, ablative} ئارتۇق كىشى قاتناشتى' },
  { id: 'weather', label: 'مەنپىي سان', source: '{city, noun, genitive} ھاۋا تېمپېراتۇرىسى {sign, select, below {نۆلدىن تۆۋەن {degrees, spellout}} other {{degrees, spellout}}} گرادۇس ({temperature} °C)' },
  { id: 'route', label: 'تىزىملىك · ئورتاق قوشۇمچە', source: '{cities, list, dative} بارىمىز' },
]);

export const messageCities = Object.freeze(['قەشقەر', 'خوتەن', 'ئاقسۇ', 'غۇلجا', 'تۇرپان']);

export const defaultMessageValues = Object.freeze({ folder: 'ھۆججەتلەر', count: 3, city: 'قەشقەر', temperature: -5 });

/**
 * Format every example for the given values. A value that can't be used (an
 * empty folder name, a missing number) gives that message an error instead of
 * failing the whole demo.
 *
 * @returns {{ id: string, source: string, text: string, notes: string[], error: string }[]}
 */
export function renderMessages({ folder, count, city, temperature }) {
  const values = { folder: String(folder ?? '').trim(), count, city, temperature, cities: ['ئۈرۈمچى', city], sign: temperature < 0 ? 'below' : 'other', degrees: Math.abs(temperature) };
  return messageExamples.map(({ id, source }) => {
    try {
      if (/\{folder\b/.test(source) && !values.folder) throw new Error('قىسقۇچ نامىنى كىرگۈزۈڭ.');
      if (/\{count\b/.test(source) && !Number.isInteger(count)) throw new Error('پۈتۈن سان كىرگۈزۈڭ.');
      if (/\{temperature\b/.test(source) && !Number.isInteger(temperature)) throw new Error('پۈتۈن سان كىرگۈزۈڭ.');
      const { text, uncertain } = formatMessageDetailed(source, values);
      return { id, source, text, notes: uncertain.map(() => 'بۇ نامنىڭ قانداق تەلەپپۇز قىلىنىدىغانلىقى يېزىلىشىدىن ئېنىق ئەمەس. شۇڭا قوشۇمچىنى ئايرىم يازدۇق. تەكشۈرۈپ بېقىڭ.'), error: '' };
    } catch (error) {
      return { id, source, text: '', notes: [], error: error instanceof Error && /[؀-ۿ]/.test(error.message) ? error.message : 'بۇ قىممەتنى ئىشلىتىپ ئۇچۇر ھاسىل قىلغىلى بولمىدى.' };
    }
  });
}

const readInteger = (input) => (input.value.trim() === '' ? NaN : Number(input.value));

/** Wire the demo markup. Returns a controller with destroy(). */
export function bindMessageLab(root) {
  const abort = new AbortController();
  const field = (name) => root.querySelector(`[data-message-input="${name}"]`);
  const update = () => {
    const results = renderMessages({
      folder: field('folder').value,
      count: readInteger(field('count')),
      city: field('city').value,
      temperature: readInteger(field('temperature')),
    });
    for (const result of results) {
      const output = root.querySelector(`[data-message-output="${result.id}"]`);
      const note = root.querySelector(`[data-message-note="${result.id}"]`);
      output.textContent = result.text;
      output.hidden = !result.text;
      note.textContent = result.error || result.notes.join(' ');
      note.classList.toggle('message-lab-error', Boolean(result.error));
    }
  };
  root.addEventListener('input', update, { signal: abort.signal });
  root.addEventListener('submit', (event) => event.preventDefault(), { signal: abort.signal });
  update();
  return { update, destroy: () => abort.abort() };
}

if (typeof document !== 'undefined') {
  const root = document.querySelector('[data-message-lab]');
  if (root) {
    const lab = bindMessageLab(root);
    window.addEventListener('pagehide', (event) => { if (!event.persisted) lab.destroy(); });
  }
}
