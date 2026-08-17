import React from 'react';

type DynamicOptions = {
  ssr?: boolean;
  loading?: () => React.ReactNode;
};

export default function dynamic<P extends object>(
  loader: () => Promise<{ default: React.ComponentType<P> }>,
  options?: DynamicOptions,
): React.ComponentType<P> {
  const LazyComponent = React.lazy(async () => {
    const loaded = await loader();
    const Component =
      typeof loaded === 'function'
        ? loaded
        : loaded.default ??
          (loaded as { AddressMapPickerInner?: React.ComponentType<P> })
            .AddressMapPickerInner;

    if (!Component) {
      throw new Error('Dynamic import did not resolve to a component.');
    }

    return { default: Component };
  });

  const Loading = options?.loading;

  return function DynamicComponent(props: P) {
    return (
      <React.Suspense fallback={Loading ? <Loading /> : null}>
        <LazyComponent {...props} />
      </React.Suspense>
    );
  };
}
