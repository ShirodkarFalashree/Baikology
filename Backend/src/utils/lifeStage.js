
const getLifeStageFromAge = (age) => {
  const numericAge = Number(age);

  if (!Number.isFinite(numericAge) || numericAge <= 0) {
    return null;
  }

  if (numericAge <= 18) return 'teen';
  if (numericAge <= 25) return 'young-adult';
  if (numericAge <= 35) return 'adulthood';
  if (numericAge <= 50) return 'older-adult';

  return 'mature';
};

module.exports = { getLifeStageFromAge };
