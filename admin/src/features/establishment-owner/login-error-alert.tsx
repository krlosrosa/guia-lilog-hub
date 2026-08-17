import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';

type LoginErrorAlertProps = {
  error?: string;
};

const GENERIC_MESSAGE =
  'Não foi possível concluir o login. Tente novamente em instantes.';

const MESSAGE_BY_ERROR_CODE: Record<string, string> = {
  oauth:
    'Falha ao concluir o login com o Google. Tente novamente para continuar.',
  login: 'Não foi possível entrar no momento. Tente novamente em instantes.',
  config:
    'O login com o Google está indisponível nesta cidade. Entre em contato com o suporte.',
};

// The code comes from the query string: own-property lookup keeps inherited
// members such as "toString" out of the message.
function resolveMessage(code: string): string {
  return Object.hasOwn(MESSAGE_BY_ERROR_CODE, code)
    ? MESSAGE_BY_ERROR_CODE[code]
    : GENERIC_MESSAGE;
}

export function LoginErrorAlert({ error }: LoginErrorAlertProps) {
  if (!error) {
    return null;
  }

  return (
    <Alert
      variant="destructive"
      className="rounded-xl text-left"
      data-component="LoginErrorAlert"
    >
      <AlertTitle>Não foi possível entrar</AlertTitle>
      <AlertDescription>{resolveMessage(error)}</AlertDescription>
    </Alert>
  );
}
