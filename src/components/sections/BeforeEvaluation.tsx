import { Box, SimpleGrid, Text } from '@mantine/core';

const answers = [
  ['¿Pueden contar sin frenar la operación?', 'No siempre. Según la operación, puede evaluarse el trabajo por sectores, turnos o ventanas horarias si los movimientos pueden controlarse de forma confiable.'],
  ['¿Qué entregan y en qué formato?', 'Al terminar te enviamos un archivo con la documentación del conteo.'],
  ['¿De qué dependen el precio y los plazos?', 'El precio depende del volumen, las ubicaciones, la duración, el personal, el horario, el desplazamiento, la complejidad y los entregables. Para definir el cronograma también evaluamos la preparación, los reconteos y si la operación sigue activa.'],
  ['¿Tienen ART?', 'Sí. Contamos con ART.'],
];

export function BeforeEvaluation() {
  return (
    <Box mb="xl">
      <Text component="h2" size="xl" fw={800} mb="md">Antes de pedir la evaluación</Text>
      <SimpleGrid component="dl" cols={{ base: 1, sm: 2 }} spacing="md" m={0}>
        {answers.map(([question, answer]) => (
          <div key={question}>
            <Text component="dt" fw={700}>{question}</Text>
            <Text component="dd" m={0} c="dimmed">{answer}</Text>
          </div>
        ))}
      </SimpleGrid>
    </Box>
  );
}
