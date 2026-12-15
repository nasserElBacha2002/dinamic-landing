import { Box, Button, Group, Paper, Text } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useCookieConsent } from '@/components/consent/CookieConsentContext';
import classes from './CookieConsentBanner.module.css';
import { isGtmEnabled } from '@/lib/analytics/gtm';

/**
 * Banner de medición. Sin aceptación no se guardan cookies de medición.
 * En advanced, Google puede recibir señales sin cookies; el texto lo dice.
 */
export function CookieConsentBanner() {
  const { choice, setChoice } = useCookieConsent();
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  if (!hydrated) return null;
  if (!isGtmEnabled()) return null;
  if (choice !== null) return null;

  return (
    <Box
      component="aside"
      aria-label="Preferencias de cookies"
      className={`ds-cookie-consent ${classes.banner}`}
      pos="fixed"
      left={0}
      right={0}
      bottom={0}

      style={{ zIndex: 1100, pointerEvents: 'none' }}
    >
      <Paper
        shadow="md"
        radius="md"
        className={classes.panel}
        maw={720}
        mx="auto"
        withBorder
        style={{ pointerEvents: 'auto' }}
      >
        <Text className={classes.copy} mb="xs" tabIndex={0}>
          Usamos Google Tag Manager, Google Analytics y Google Ads (Google LLC, Estados Unidos) para medir visitas y
          solicitudes de contacto. Sin aceptación no guardamos cookies de medición; Google puede recibir señales sin
          cookies (pings sin identificadores persistentes) para medición agregada. Si aceptás, se usan cookies _ga y
          _gcl_*. El evento de contacto no envía datos personales. Las cookies estrictamente necesarias para la
          seguridad del sitio pueden usarse sin consentimiento adicional. Podés cambiar o revocar tu decisión en
          cualquier momento desde «Configuración de cookies».
        </Text>
        <Group justify="flex-end" gap="xs" wrap="wrap">
          <Button variant="default" size="compact-sm" onClick={() => setChoice('essential')}>
            Solo necesarias
          </Button>
          <Button size="compact-sm" onClick={() => setChoice('measurement')}>
            Aceptar cookies de medición
          </Button>
        </Group>
      </Paper>
    </Box>
  );
}