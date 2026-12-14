import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  emailDeConfirmacao,
  emailDoCodigo,
  emailDeRecuperacao,
} from './email-conta.conteudo';

@Injectable()
export class EmailContaMailer {
  private readonly logger = new Logger(EmailContaMailer.name);

  constructor(private readonly config: ConfigService) {}

  verificarConfiguracao() {
    this.configuracao();
  }

  enviar(destinatario: string, codigo: string, validadeMinutos: number) {
    return this.entregar(destinatario, emailDoCodigo(codigo, validadeMinutos));
  }

  enviarRecuperacao(destinatario: string, url: string) {
    return this.entregar(destinatario, emailDeRecuperacao(url));
  }

  async enviarConfirmacao(destinatario: string) {
    try {
      await this.entregar(destinatario, emailDeConfirmacao());
    } catch {
      this.logger.warn(
        'A conta foi verificada, mas o e-mail de confirmação não foi aceito.',
      );
    }
  }

  private async entregar(
    destinatario: string,
    conteudo: ReturnType<typeof emailDoCodigo>,
  ) {
    const { chave, remetente } = this.configuracao();
    try {
      const resposta = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': chave, 'content-type': 'application/json' },
        body: JSON.stringify({
          sender: { name: 'EloPro', email: remetente },
          to: [{ email: destinatario }],
          ...conteudo,
        }),
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
      });
      await resposta.body?.cancel();
      if (resposta.ok) return;
      this.logger.warn(`O Brevo recusou o e-mail (HTTP ${resposta.status}).`);
    } catch {
      this.logger.warn('Não foi possível obter uma resposta do Brevo.');
    }
    throw new ServiceUnavailableException(
      'Não foi possível enviar o e-mail. Tente novamente em instantes.',
    );
  }

  private configuracao() {
    const chave = this.config.get<string>('BREVO_API_KEY')?.trim();
    const remetente = this.config.get<string>('BREVO_SENDER_EMAIL')?.trim();
    if (!chave || !remetente) {
      throw new ServiceUnavailableException(
        'O envio de e-mail está indisponível no momento.',
      );
    }
    return { chave, remetente };
  }
}
