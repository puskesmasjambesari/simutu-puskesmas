export const APP_CONFIG = {
  APP_NAME: 'SIMUTU PUSKESMAS',
  APP_VERSION: '1.0.0',
  WORKER_BASE_URL: 'https://simutu-puskesmas-api.sip-puskesmas-jambesari.workers.dev',
  DEFAULT_CSV_VERSION: 'v2026',
  DATA_BASE_PATH: './data',
  REQUEST_TIMEOUT_MS: 28000,
  PERIOD_OPTIONS: [
    { code: 'TW1', label: 'Triwulan I (Jan–Mar)', months: [1, 2, 3] },
    { code: 'TW2', label: 'Triwulan II (Apr–Jun)', months: [4, 5, 6] },
    { code: 'TW3', label: 'Triwulan III (Jul–Sep)', months: [7, 8, 9] },
    { code: 'TW4', label: 'Triwulan IV (Okt–Des)', months: [10, 11, 12] },
    { code: 'TAHUNAN', label: 'Tahunan (Jan–Des)', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] }
  ]
};
