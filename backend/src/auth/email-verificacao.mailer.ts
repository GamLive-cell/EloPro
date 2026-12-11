import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class EmailVerificacaoMailer {
  private readonly logger = new Logger(EmailVerificacaoMailer.name);

  constructor(private readonly config: ConfigService) {}

  verificarConfiguracao() {
    this.configuracao();
  }

  async enviar(destinatario: string, codigo: string, validadeMinutos: number) {
    const { chave, remetente } = this.configuracao();
    const mensagem = `Seu código de verificação do EloPro é ${codigo}. Ele vale por ${validadeMinutos} minutos.`;
    try {
      const resposta = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': chave, 'content-type': 'application/json' },
        body: JSON.stringify({
          sender: { name: 'EloPro', email: remetente },
          to: [{ email: destinatario }],
          subject: 'Seu código de verificação do EloPro',
          textContent: `${mensagem}\n\nSe você não solicitou este código, ignore o e-mail.`,
        }),
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
      });
      await resposta.body?.cancel();
      if (resposta.ok) return;
      this.logger.warn(
        `O Brevo recusou o envio do código (HTTP ${resposta.status}).`,
      );
    } catch {
      this.logger.warn('Não foi possível obter uma resposta do Brevo.');
    }
    throw new ServiceUnavailableException(
      'Não foi possível enviar o código. Tente novamente em instantes.',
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
