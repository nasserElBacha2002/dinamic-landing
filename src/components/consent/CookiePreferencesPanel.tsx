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
        <Text size="sm">
          Las cookies de medición (Google Tag Manager) solo se activan si aceptás. Podés cambiar o revocar tu decisión en
          cualquier momento.
        </Text>
        <Group justify="flex-end" gap="sm" wrap="wrap">
          <Button variant="default" onClick={() => setChoice('essential')}>
            Solo necesarias
          </Button>
          <Button onClick={() => setChoice('measurement')}>Aceptar cookies de medición</Button>
        </Group>
      </Stack>
      <Box component="p" fz="xs" c="dimmed" mt="md" m={0}>
        La revocación no borra datos ya enviados a terceros. Eliminamos cookies de medición en este dominio cuando es
        técnicamente posible.
      </Box>
    </Modal>
  );
}