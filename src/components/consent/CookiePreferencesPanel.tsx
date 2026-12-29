import { Box, Button, Drawer, Group, Modal, Stack, Text } from '@mantine/core';
import { useSyncExternalStore } from 'react';
import { useCookieConsent } from '@/components/consent/CookieConsentContext';
import { isGtmEnabled } from '@/lib/analytics/gtm';
import classes from './CookiePreferencesPanel.module.css';

function subscribeNarrowViewport(onStoreChange: () => void) {
  if (typeof window === 'undefined') return () => undefined;
  const mq = window.matchMedia('(max-width: 47.99em)');
  mq.addEventListener('change', onStoreChange);
  return () => mq.removeEventListener('change', onStoreChange);
}

function getNarrowViewport() {
  return typeof window !== 'undefined' && window.matchMedia('(max-width: 47.99em)').matches;
}

function getServerNarrowViewport() {
  return false;
}

function CookiePreferencesBody({
  current,
  onEssential,
  onMeasurement,
}: {
  current: string;
  onEssential: () => void;
  onMeasurement: () => void;
}) {
  return (
    <Box className={classes.shell} data-ds-cookie-panel="">
      <Text size="sm" c="dimmed" mb="sm">
        Estado actual: <strong>{current}</strong>
      </Text>
      <Box className={classes.scrollRegion}>
        <Stack gap="sm">
          <Text size="sm" fw={700}>
            Quién mide y para qué
          </Text>
          <Text size="sm">
            Usamos Google Tag Manager, Google Analytics y Google Ads, de Google LLC (Estados Unidos), para medir las
            visitas al sitio y las solicitudes de contacto.
          </Text>
          <Text size="sm" fw={700}>
            Analítica por defecto y publicidad solo si aceptás
          </Text>
          <Text size="sm">
            Google Analytics usa cookies analíticas por defecto. La publicidad solo se habilita si aceptás. Si elegís
            «Solo necesarias», rechazás ambas. Google puede recibir señales sin cookies (pings sin identificadores
            persistentes) para una medición agregada.
          </Text>
          <Text size="sm" fw={700}>
            Con aceptación
          </Text>
          <Text size="sm">
            Si aceptás las cookies de medición, el sitio permite cookies como _ga y _gcl_*.
          </Text>
          <Text size="sm" fw={700}>
            Solicitud de contacto
          </Text>
          <Text size="sm">
            El evento de contacto que se envía a la medición no incluye datos personales: no viajan el email, el
            teléfono, el nombre, la empresa ni el texto libre del mensaje.
          </Text>
          <Text size="sm" fw={700}>
            Cómo cambiar o revocar
          </Text>
          <Text size="sm">
            Podés cambiar o revocar tu decisión en cualquier momento desde este panel o desde «Configuración de
            cookies» en el pie de página. «Solo necesarias» deja el consentimiento en denegado y «Aceptar cookies de
            medición» lo vuelve a permitir. No borramos por código las cookies _ga ni _gcl_* que ya estén en el
            navegador: Google deja de usarlas para medir. La revocación no borra datos ya enviados a terceros.
          </Text>
          <Text component="p" fz="xs" c="dimmed" m={0}>
            Última actualización: 2 de diciembre de 2026.
          </Text>
        </Stack>
      </Box>
      <Box className={classes.actionFooter}>
        <Group justify="flex-end" gap="sm" wrap="wrap" className={classes.actions}>
          <Button variant="default" onClick={onEssential}>
            Solo necesarias
          </Button>
          <Button onClick={onMeasurement}>Aceptar cookies de medición</Button>
        </Group>
      </Box>
    </Box>
  );
}

export function CookiePreferencesPanel() {
  const { choice, setChoice, preferencesOpen, closePreferences } = useCookieConsent();
  const narrowViewport = useSyncExternalStore(subscribeNarrowViewport, getNarrowViewport, getServerNarrowViewport);
  if (!isGtmEnabled()) return null;

  const current =
    choice === 'measurement'
      ? 'Medición y publicidad habilitadas'
      : choice === 'essential'
        ? 'Solo cookies necesarias'
        : 'Sin elección guardada';

  const body = (
    <CookiePreferencesBody
      current={current}
      onEssential={() => setChoice('essential')}
      onMeasurement={() => setChoice('measurement')}
    />
  );

  if (narrowViewport) {
    return (
      <Drawer
        opened={preferencesOpen}
        onClose={closePreferences}
        position="bottom"
        size="92%"
        title="Configuración de cookies"
        zIndex={1200}
        styles={{
          content: { height: '92dvh', maxHeight: '92dvh', display: 'flex', flexDirection: 'column' },
          body: {
            flex: 1,
            minHeight: 0,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          },
        }}
      >
        {body}
      </Drawer>
    );
  }

  return (
    <Modal
      opened={preferencesOpen}
      onClose={closePreferences}
      title="Configuración de cookies"
      centered
      size="md"
      zIndex={1200}
      styles={{
        content: { maxHeight: 'min(92dvh, 44rem)' },
        body: { display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' },
      }}
    >
      {body}
    </Modal>
  );
}