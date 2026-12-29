// Tickthrough 1.1.1: every fixed value lives here.
(function (root) {
  'use strict';
  const SITE = 'https://darkmessiah0071.github.io/tickthrough';
  root.TT = root.TT || {};
  root.TT.config = Object.freeze({
    VERSION: '1.1.1',
    EXTPAY_ID: 'tickthrough',
    CHROME_ID: 'hjakbgkllbjafjafcjhpdeicdccelajb',
    // Nicknames must match the plans on the ExtensionPay dashboard exactly.
    PLANS: Object.freeze([
      { nickname: 'monthly', label: 'Monthly', price: '$3.99', per: 'per month, renews monthly' },
      { nickname: 'yearly', label: 'Yearly', price: '$19.99', per: 'per year, renews yearly' },
      { nickname: 'lifetime', label: 'Lifetime', price: '$34.99', per: 'one payment, no renewal' }
    ]),
    BASIC_LIMIT: 150,
    MAX_PROFILES: 100,
    NAME_MAX: 60,
    NOTE_MAX: 500,
    GOAL_MAX: 80,
    MAX_GOALS: 200,
    LICENSE_GRACE_MS: 72 * 3600 * 1000,
    LINKS: Object.freeze({
      site: SITE + '/',
      share: SITE + '/view.html',
      privacy: SITE + '/privacy.html',
      terms: SITE + '/terms.html',
      support: SITE + '/support.html',
      review: 'https://chromewebstore.google.com/detail/hjakbgkllbjafjafcjhpdeicdccelajb/reviews',
      report: 'https://github.com/darkmessiah0071/tickthrough/issues/new'
    })
  });
})(typeof self !== 'undefined' ? self : globalThis);
