import { Box, Button, Group, Modal, Stack, Text } from '@mantine/core';
import { useCookieConsent } from '@/components/consent/CookieConsentContext';
import { isGtmEnabled } from '@/lib/analytics/gtm';

export function CookiePreferencesPanel() {
  const { choice, setChoice, preferencesOpen, closePreferences } = useCookieConsent();
  if (!isGtmEnabled()) return null;

  const current =
    choice === 'measurement'
      ? 'Medición y publicidad habilitadas'
      : choice === 'essential'
        ? 'Solo cookies necesarias'
        : 'Sin elección guardada';

  return (
    <Modal
      opened={preferencesOpen}
      onClose={closePreferences}
      title="Configuración de cookies"
      centered
      size="md"
      zIndex={1200}
    >
      <Stack gap="md">
        <Text size="sm" c="dimmed">
          Estado actual: <strong>{current}</strong>
        </Text>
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
            Google Analytics usa cookies analíticas por defecto. La publicidad solo se habilita si aceptás.
            Si elegís «Solo necesarias», rechazás ambas. Google puede
            recibir señales sin cookies (pings sin identificadores persistentes) para una medición agregada.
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
        </Stack>
        <Group justify="flex-end" gap="sm" wrap="wrap">
          <Button variant="default" onClick={() => setChoice('essential')}>
            Solo necesarias
          </Button>
          <Button onClick={() => setChoice('measurement')}>Aceptar cookies de medición</Button>
        </Group>
      </Stack>
      <Box component="p" fz="xs" c="dimmed" mt="md" m={0}>
        Última actualización: 2 de diciembre de 2026.
      </Box>
    </Modal>
  );
}