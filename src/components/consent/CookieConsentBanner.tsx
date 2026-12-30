import { Anchor, Box, Button, Group, Paper, Text } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useCookieConsent } from '@/components/consent/CookieConsentContext';
import classes from './CookieConsentBanner.module.css';
import { isGtmEnabled } from '@/lib/analytics/gtm';

function scheduleBannerReveal(onReveal: () => void): () => void {
  let cancelled = false;
  const run = () => {
    if (!cancelled) onReveal();
  };
  let handle = 0;
  const start = () => {
    if (typeof requestIdleCallback === 'function') {
      handle = requestIdleCallback(run, { timeout: 2200 });
    } else {
      handle = window.setTimeout(run, 400);
    }
  };
  requestAnimationFrame(() => requestAnimationFrame(start));
  return () => {
    cancelled = true;
    if (typeof requestIdleCallback === 'function') {
      cancelIdleCallback(handle);
    } else {
      clearTimeout(handle);
    }
  };
}

/**
 * Banner de medición.
 * El panel de privacidad detalla las señales sin cookies y las opciones de medición.
 */
type CookieConsentBannerProps = {
  /** Muestra el banner en cuanto hidrata (p. ej. recuperación sin App completa). */
  immediateReveal?: boolean;
};

export function CookieConsentBanner({ immediateReveal = false }: CookieConsentBannerProps) {
  const { choice, setChoice, openPreferences } = useCookieConsent();
  const [hydrated, setHydrated] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || choice !== null) return;
    if (immediateReveal) {
      setVisible(true);
      return;
    }
    return scheduleBannerReveal(() => setVisible(true));
  }, [hydrated, choice, immediateReveal]);

  if (!hydrated || !visible) return null;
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
        <Group className={classes.row} justify="space-between" align="center" wrap="nowrap" gap="sm">
          <Text className={classes.copy} m={0}>
            Cookies analíticas por defecto; publicidad solo si aceptás.{' '}
            <Anchor component="button" type="button" inherit underline="always" onClick={openPreferences}>
              Privacidad
            </Anchor>
          </Text>
          <Group className={classes.actions} gap="xs" wrap="nowrap" grow={false}>
            <Button variant="default" size="compact-sm" className={classes.btn} onClick={() => setChoice('essential')}>
              Solo necesarias
            </Button>
            <Button
              aria-label="Aceptar cookies de medición"
              size="compact-sm"
              className={classes.btn}
              onClick={() => setChoice('measurement')}
            >
              Aceptar
            </Button>
          </Group>
        </Group>
      </Paper>
    </Box>
  );
}
