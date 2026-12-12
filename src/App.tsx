import React, { useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { I18nProvider } from './lib/i18nContext';
import { resolveAppRoute, safePushPath, type AppRouteKey } from './lib/safeEnv';
import { TitlePage } from './pages/TitlePage';
import { HostPage } from './pages/HostPage';
import { PlayPage } from './pages/PlayPage';
import { SimPage } from './pages/SimPage';

function routeFromTarget(pathWithQuery: string): AppRouteKey {
  const basePath = pathWithQuery.split('?')[0] || '/';
  if (/\/host\/?$/i.test(basePath)) return '/host';
  if (/\/play\/?$/i.test(basePath)) return '/play';
  if (/\/sim\/?$/i.test(basePath)) return '/sim';
  return '/';
}

const RouterView: React.FC = () => {
  const [route, setRoute] = useState<AppRouteKey>(() => resolveAppRoute());

  useEffect(() => {
    const syncRoute = () => {
      setRoute(resolveAppRoute());
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  const navigate = (pathWithQuery: string) => {
    safePushPath(pathWithQuery);
    setRoute(routeFromTarget(pathWithQuery));
  };

  if (route === '/host') return <HostPage onNavigate={navigate} />;
  if (route === '/play') return <PlayPage onNavigate={navigate} />;
  if (route === '/sim') return <SimPage onNavigate={navigate} />;
  return <TitlePage onNavigate={navigate} />;
};

export const App: React.FC = () => {
  return (
    <MotionConfig reducedMotion="user">
      <I18nProvider>
        <RouterView />
      </I18nProvider>
    </MotionConfig>
  );
};

export default App;
