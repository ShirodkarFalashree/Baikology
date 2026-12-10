/**
 * Resolves the appropriate life-stage or pregnancy-stage illustration from /public
 * based on user age and (optionally) pregnancy week.
 */
export function getLifeStageImage({ age, pregnancyWeek = null } = {}) {
  if (typeof pregnancyWeek === 'number' && !Number.isNaN(pregnancyWeek) && pregnancyWeek > 0) {
    if (pregnancyWeek <= 12) {
      return {
        src: '/older_adult.png',
        alt: 'Early pregnancy (first 3 months)',
        label: 'First Trimester',
      };
    }
    if (pregnancyWeek <= 24) {
      return {
        src: '/three_five_months.png',
        alt: 'Pregnancy 3 to 5 months',
        label: '3–5 Months',
      };
    }
    if (pregnancyWeek <= 32) {
      return {
        src: '/six_seven_month.png',
        alt: 'Pregnancy 6 to 7 months',
        label: '6–7 Months',
      };
    }
    return {
      src: '/eight_nine_months.png',
      alt: 'Pregnancy 8 to 9 months',
      label: '8–9 Months',
    };
  }

  const numericAge = Number(age);
  if (Number.isFinite(numericAge) && numericAge > 0) {
    if (numericAge <= 18) {
      return {
        src: '/teenage.png',
        alt: 'Teenage wellness stage',
        label: 'Teenage',
      };
    }
    if (numericAge <= 25) {
      return {
        src: '/young_adult.png',
        alt: 'Young adult wellness stage',
        label: 'Young Adult',
      };
    }
    if (numericAge <= 35) {
      return {
        src: '/adult.png',
        alt: 'Adult wellness stage',
        label: 'Adult',
      };
    }
    if (numericAge <= 50) {
      return {
        src: '/older_adult.png',
        alt: 'Older adult wellness stage',
        label: 'Older Adult',
      };
    }
    return {
      src: '/old.png',
      alt: 'Mature wellness stage',
      label: '50+ Wisdom',
    };
  }

  return {
    src: '/adult.png',
    alt: 'Baikology wellness stage',
    label: 'Wellness Journey',
  };
}
export function getLifeStageId(age) {
  const numericAge = Number(age);

  if (!Number.isFinite(numericAge) || numericAge <= 0) {
    return null;
  }

  if (numericAge <= 18) return 'teen';
  if (numericAge <= 25) return 'young-adult';
  if (numericAge <= 35) return 'adulthood';
  if (numericAge <= 50) return 'older-adult';

  return 'mature';
}