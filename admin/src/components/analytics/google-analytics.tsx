import { GoogleAnalytics } from '@next/third-parties/google';
import Script from 'next/script';

type GoogleAnalyticsProviderProps = {
  measurementId: string;
};

export function GoogleAnalyticsProvider({
  measurementId,
}: GoogleAnalyticsProviderProps) {
  return (
    <>
      <Script id="ga-consent-default" strategy="beforeInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('consent', 'default', {
            analytics_storage: 'denied',
            ad_storage: 'denied',
            ad_user_data: 'denied',
            ad_personalization: 'denied',
          });
        `}
      </Script>
      <GoogleAnalytics gaId={measurementId} />
    </>
  );
}
