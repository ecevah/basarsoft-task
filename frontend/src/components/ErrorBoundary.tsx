import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button, Center, Stack, Text, Title } from '@mantine/core';

interface State {
  error: Error | null;
}

/** Last line of defence: a render error shows a recoverable message instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <Center h="100%">
        <Stack align="center" gap="sm" maw={420} p="md">
          <Title order={3}>Bir şeyler ters gitti</Title>
          <Text c="dimmed" ta="center">
            Uygulama beklenmeyen bir hatayla karşılaştı. Sayfayı yenileyerek devam edebilirsiniz.
          </Text>
          <Text size="xs" ff="monospace" c="red">{this.state.error.message}</Text>
          <Button onClick={() => window.location.reload()}>Sayfayı yenile</Button>
        </Stack>
      </Center>
    );
  }
}
