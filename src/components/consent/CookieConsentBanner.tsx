import { Anchor, Box, Button, Group, Paper, Text } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useCookieConsent } from '@/components/consent/CookieConsentContext';
import classes from './CookieConsentBanner.module.css';
import { isGtmEnabled } from '@/lib/analytics/gtm';

/**
 * Banner de medición.
 * El panel de privacidad detalla las señales sin cookies y las opciones de medición.
 */
export function CookieConsentBanner() {
  const { choice, setChoice, openPreferences } = useCookieConsent();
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
        <Text className={classes.copy} mb="xs">
          Google Analytics usa cookies analíticas por defecto. La publicidad solo se habilita si aceptás.
          Podés rechazar las cookies o cambiar tu decisión en{' '}
          <Anchor component="button" type="button" inherit underline="always" onClick={openPreferences}>
            Privacidad
          </Anchor>.
        </Text>
        <Group justify="flex-end" gap="xs" wrap="wrap">
          <Button variant="default" size="compact-sm" mih={32} onClick={() => setChoice('essential')}>
            Solo necesarias
          </Button>
          <Button aria-label="Aceptar cookies de medición" size="compact-sm" mih={32} onClick={() => setChoice('measurement')}>
            Aceptar
          </Button>
        </Group>
      </Paper>
    </Box>
  );
}