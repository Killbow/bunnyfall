export const isSeparator = (c) => c === ' ' || c === '-' || c === '\'';

export function getNumberOfWords(s, start, stop) {
  let count = 0;
  for (let i = start; i < stop; i++) if (isSeparator(s[i])) count++;
  return count;
}

export function distanceMatch(text, relevance) { return { text, relevance }; }

const RELEVANCE_DROP = 0.1;
export const getRelevance = (distance) => Math.exp(-RELEVANCE_DROP * distance);

function compareMatches(a, b) {
  if (a.relevance < b.relevance) return -1;
  if (a.relevance > b.relevance) return 1;
  if (b.text < a.text) return -1;
  if (b.text > a.text) return 1;
  return 0;
}

class PriorityQueue {
  constructor() { this.data = []; }

  enqueue(item) {
    this.data.push(item);
    let childIndex = this.data.length - 1;
    while (childIndex > 0) {
      const parentIndex = Math.trunc((childIndex - 1) / 2);
      if (compareMatches(this.data[childIndex], this.data[parentIndex]) >= 0) break;
      const tmp = this.data[childIndex];
      this.data[childIndex] = this.data[parentIndex];
      this.data[parentIndex] = tmp;
      childIndex = parentIndex;
    }
  }

  dequeue() {
    if (this.data.length === 0) throw new Error('PriorityQueue is empty');
    let lastIndex = this.data.length - 1;
    const frontItem = this.data[0];
    this.data[0] = this.data[lastIndex];
    this.data.pop();
    --lastIndex;
    let parentIndex = 0;
    for (;;) {
      let leftChildIndex = parentIndex * 2 + 1;
      if (leftChildIndex > lastIndex) break;
      const rightChildIndex = leftChildIndex + 1;
      if (rightChildIndex <= lastIndex
        && compareMatches(this.data[rightChildIndex], this.data[leftChildIndex]) < 0) {
        leftChildIndex = rightChildIndex;
      }
      if (compareMatches(this.data[parentIndex], this.data[leftChildIndex]) <= 0) break;
      const tmp = this.data[parentIndex];
      this.data[parentIndex] = this.data[leftChildIndex];
      this.data[leftChildIndex] = tmp;
      parentIndex = leftChildIndex;
    }
    return frontItem;
  }

  peek() {
    if (this.data.length === 0) throw new Error('PriorityQueue is empty');
    return this.data[0];
  }

  count() { return this.data.length; }
}

export class EditDistance {
  constructor(canonizeString, insertCost, deleteCost, replaceCost, seekCost, trimCost) {
    this.canonizeString = canonizeString;
    this.insertCost = insertCost;
    this.deleteCost = deleteCost;
    this.replaceCost = replaceCost;
    this.seekCost = seekCost;
    this.trimCost = trimCost;
    this.dictionary = [];
  }

  setDictionary(dictionary) {
    const byDisplay = new Map();
    for (const s of dictionary) byDisplay.set(s, this.canonizeString(s));
    this.dictionary = [...byDisplay.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  }

  getDistance(s1, s2, upperBound = Infinity) {
    const l1 = s1.length;
    const l2 = s2.length;

    let row = new Float64Array(l2 + 1);
    for (let j = 0; j <= l2; j++) row[j] = this.seekCost(s2, j);

    let futureRow = new Float64Array(l2 + 1);

    for (let i = 0; i < l1; i++) {
      let foundLesser = upperBound === Infinity;

      futureRow[0] = row[0] + this.deleteCost(s1[i]);
      if (!foundLesser && futureRow[0] <= upperBound) foundLesser = true;

      for (let j1 = 0; j1 < l2; j1++) {
        if (s1[i] === s2[j1]) {
          futureRow[j1 + 1] = row[j1];
        } else {
          futureRow[j1 + 1] = Math.min(
            Math.min(row[j1 + 1] + this.deleteCost(s1[i]),
              futureRow[j1] + this.insertCost(s2[j1])),
            row[j1] + this.replaceCost(s1[i], s2[j1]));
        }
        if (!foundLesser && futureRow[j1 + 1] <= upperBound) foundLesser = true;
      }
      if (!foundLesser) return Infinity;

      const temp = row;
      row = futureRow;
      futureRow = temp;
    }

    let min = Number.MAX_VALUE;
    for (let j = 0; j <= l2; j++) {
      const cost = row[j] + this.trimCost(s2, j);
      if (cost < min) min = cost;
    }
    return min;
  }

  findBestMatches(needle, ntop) {
    const canonizedNeedle = this.canonizeString(needle);
    const kept = new PriorityQueue();
    let worseKeptDistance = Infinity;
    for (const [display, canonized] of this.dictionary) {
      const answerDistance = this.getDistance(canonizedNeedle, canonized, worseKeptDistance);
      if (answerDistance < worseKeptDistance) {
        kept.enqueue({ text: display, distance: answerDistance, relevance: getRelevance(answerDistance) });
        if (kept.count() > ntop) {
          kept.dequeue();
          worseKeptDistance = kept.peek().distance;
        }
      }
    }
    const result = new Array(kept.count());
    for (let i = kept.count(); i-- > 0;) {
      const m = kept.dequeue();
      result[i] = distanceMatch(m.text, m.relevance);
    }
    return result;
  }
}

export const PREFIX_WORDS_PADDING = 0.8;
export const WORD_PREFIX_PADDING = 0.8;
export const WORD_SUFFIX_PADDING = 0.4;
export const SUFFIX_WORDS_PADDING = 0.4;

export function getDaggerfallDistance() {
  return new EditDistance(
    (s) => s.trim().toLowerCase(),
    (c) => (isSeparator(c) ? 3 : 12),
    (c) => (isSeparator(c) ? 3 : 12),
    (c1, c2) => {
      if (isSeparator(c1) && isSeparator(c2)) return 3;
      return 18;
    },
    (s, stop) => {
      if (stop === 0) return 0;
      const lastChar = s[stop - 1];
      if (isSeparator(lastChar)) return PREFIX_WORDS_PADDING * getNumberOfWords(s, 0, stop);
      let beginningOfWord = stop - 1;
      while (beginningOfWord > 0 && !isSeparator(s[beginningOfWord - 1])) beginningOfWord--;
      return WORD_PREFIX_PADDING * (stop - beginningOfWord)
        + PREFIX_WORDS_PADDING * getNumberOfWords(s, 0, beginningOfWord);
    },
    (s, start) => {
      const l = s.length;
      if (start === l) return 0;
      const firstChar = s[start];
      if (isSeparator(firstChar)) return SUFFIX_WORDS_PADDING * getNumberOfWords(s, start, l);
      let endOfWord = start + 1;
      while (endOfWord < l && !isSeparator(s[endOfWord])) endOfWord++;
      return WORD_SUFFIX_PADDING * (endOfWord - start)
        + SUFFIX_WORDS_PADDING * getNumberOfWords(s, endOfWord, l);
    });
}

export class MatchesCutOff {
  constructor(bestRelevance) {
    this.threshold = bestRelevance === 1 ? 1 : bestRelevance * 0.5;
  }

  keep(relevance) { return relevance >= this.threshold; }
}
