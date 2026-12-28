import { repeatedWords, weakPhrases } from "./vocabulary";

const answers = [
  {
    position: 1,
    transcript: "Um, I checked the release again. It was very late.",
    attemptId: "a1",
    timings: [
      ["I", 0.5, 0.6],
      ["checked", 0.7, 1],
      ["the", 1.1, 1.2],
      ["release", 1.3, 1.8],
      ["again", 1.9, 2.3],
      ["It", 3, 3.1],
      ["was", 3.2, 3.4],
      ["very", 3.5, 3.8],
      ["late", 3.9, 4.4],
    ] as [string, number, number][],
  },
  { position: 2, transcript: "We tested again and again." },
];

describe("repeatedWords", () => {
  it("lists a repeated word with each sentence, timed where the recording allows", () => {
    const [again, ...rest] = repeatedWords(answers, ["How did it go?"]);
    expect(rest).toEqual([]);
    expect(again).toMatchObject({ word: "again", count: 3, answers: 2 });
    expect(again.uses).toEqual([
      { position: 1, sentence: "Um, I checked the release again.", attemptId: "a1", start: 0.5, end: 2.3 },
      { position: 2, sentence: "We tested again and again." },
    ]);
  });
});

describe("weakPhrases", () => {
  it("finds very and really phrases once is enough, but not before little words", () => {
    const phrases = weakPhrases([
      { position: 1, transcript: "It was very good. Thank you very much. I really think so." },
      { position: 2, transcript: "I was really tired, very good night." },
    ]);
    expect(phrases.map((p) => [p.word, p.count, p.answers])).toEqual([
      ["very good", 2, 2],
      ["really tired", 1, 1],
    ]);
  });
});
