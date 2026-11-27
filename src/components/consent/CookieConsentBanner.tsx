import { Box, Button, Group, Paper, Text } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useCookieConsent } from '@/components/consent/CookieConsentContext';
import { isGtmEnabled } from '@/lib/analytics/gtm';

/**
 * Banner mínimo: sin cookies de medición/publicidad hasta que el usuario acepte.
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
      className="ds-cookie-consent"
      pos="fixed"
      left={0}
      right={0}
      bottom={0}
      p="md"
      style={{ zIndex: 1100, pointerEvents: 'none' }}
    >
      <Paper
        shadow="md"
        radius="md"
        p="md"
        maw={720}
        mx="auto"
        withBorder
        style={{ pointerEvents: 'auto' }}
      >
        <Text fz="sm" mb="sm">
          Usamos cookies de medición y publicidad (Google Tag Manager) para entender el uso del sitio y medir
          consultas. Solo se activan si las aceptás. Las cookies estrictamente necesarias para la seguridad del sitio
          pueden usarse sin consentimiento adicional.
        </Text>
        <Group justify="flex-end" gap="sm" wrap="wrap">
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