export const EXPIRE_GRACE_PERIODS_JOB = 'expire-grace-periods';
export const NOTIFY_TRIAL_ENDING_JOB = 'notify-trial-ending';
export const EXPIRE_CHECKOUT_SESSIONS_JOB = 'expire-checkout-sessions';

export const EXPIRE_GRACE_PERIODS_SCHEDULER_ID = 'billing-expire-grace-periods-daily';
export const NOTIFY_TRIAL_ENDING_SCHEDULER_ID = 'billing-notify-trial-ending-daily';
export const EXPIRE_CHECKOUT_SESSIONS_SCHEDULER_ID =
  'billing-expire-checkout-sessions-daily';

/** Daily cron at 03:00 UTC — grace expiry before trial notifications. */
export const BILLING_MAINTENANCE_DAILY_CRON = '0 3 * * *';

export const TRIAL_ENDING_NOTIFICATION_DAYS = [7, 3, 1] as const;
