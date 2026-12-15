export const GA4_MEASUREMENT_ID = 'G-F8CLYE6SGM';
export const GOOGLE_ADS_ID = 'AW-18573101081';

const conversionValue = { value: 1, currency: 'ARS' } as const;

export const ADS_CONVERSIONS = {
  // GTM-N7NS8Z47 owns the primary conversion triggered by generate_lead.
  leadFormPrimary: {
    sendTo: `${GOOGLE_ADS_ID}/feZtCO_D7bcdEJmQrJhF`,
    ...conversionValue,
  },
  whatsappClick: {
    sendTo: `${GOOGLE_ADS_ID}/54ykCMvhqMwdEJmQrJhF`,
    ...conversionValue,
  },
  phoneClick: {
    sendTo: `${GOOGLE_ADS_ID}/0oG9CM7hqMwdEJmQrJhF`,
    ...conversionValue,
  },
} as const;
