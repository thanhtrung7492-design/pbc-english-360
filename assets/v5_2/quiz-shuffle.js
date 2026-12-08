(() => {
  'use strict';

  function fromAnswers(texts, correctIndex) {
    return texts.map((text, id) => ({id, text, correct: id === correctIndex}));
  }

  function shuffle(optionSets, random = Math.random) {
    let previous = -1;
    let beforePrevious = -1;
    return optionSets.map(options => {
      const marked = options.filter(option => option.correct);
      if (options.length < 2 || marked.length !== 1) {
        throw new TypeError('Each quiz question needs at least two options and exactly one correct answer.');
      }

      const [correct] = marked;
      const allowed = options
        .map((_, index) => index)
        .filter(index => index !== previous || previous !== beforePrevious);
      const position = allowed[Math.floor(random() * allowed.length)];

      // Shuffle the distractors independently of the correct answer's allowed position.
      const order = options.filter(option => option !== correct);
      for (let index = order.length - 1; index > 0; index--) {
        const other = Math.floor(random() * (index + 1));
        [order[index], order[other]] = [order[other], order[index]];
      }
      order.splice(position, 0, correct);
      beforePrevious = previous;
      previous = position;
      return {options: order, correct};
    });
  }

  window.PBCQuiz = Object.freeze({fromAnswers, shuffle});
})();
