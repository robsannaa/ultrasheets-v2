// Rotating loading words for consulting/finance aesthetic
export const loadingWords = [
  "Analyzing",
  "Crunching",
  "Processing",
  "Evaluating",
  "Optimizing",
  "Synthesizing",
  "Calculating",
  "Assessing",
  "Modeling",
  "Validating",
  "Benchmarking",
  "Forecasting",
  "Structuring",
  "Quantifying",
  "Streamlining",
  "Maximizing",
  "Mitigating",
  "Leveraging",
  "Driving",
  "Scaling",
];

export const getRandomLoadingWord = () => {
  return loadingWords[Math.floor(Math.random() * loadingWords.length)];
};
