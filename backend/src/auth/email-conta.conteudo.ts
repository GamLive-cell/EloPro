const logoEloPro =
  'https://raw.githubusercontent.com/GamLive-cell/EloPro/83009c25d19450e60e38c3883c15abcb76e370a6/frontend/public/assets/elopro-oficial.png';

interface EmailContaConteudo {
  subject: string;
  textContent: string;
  htmlContent: string;
}

function layout(titulo: string, preCabecalho: string, corpo: string): string {
  return `<!doctype html>
<html lang="pt-BR">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;background-color:#eff4f9;">
  <span style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${preCabecalho}</span>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#eff4f9">
    <tr><td align="center" style="padding:26px 12px;">
      <!--[if mso]><table role="presentation" width="560" align="center"><tr><td><![endif]-->
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff"
        style="max-width:560px;border:1px solid #d9e3ef;border-top:5px solid #2761e6;border-radius:12px;">
        <tr><td style="padding:12px 23px;border-bottom:1px solid #e8eef6;">
          <img src="${logoEloPro}" alt="EloPro" width="198" height="66"
            style="display:block;border:0;color:#153057;font:700 22px Arial,sans-serif;">
        </td></tr>
        <tr><td style="padding:26px;color:#112847;font:16px/1.6 Arial,sans-serif;">
          <h1 style="margin:0 0 12px;color:#112847;font:700 27px/1.22 Arial,sans-serif;">${titulo}</h1>
          ${corpo}
        </td></tr>
        <tr><td bgcolor="#f7faff" style="padding:16px 26px;border-top:1px solid #e8eef6;color:#385574;font:14px/1.5 Arial,sans-serif;">
          Equipe EloPro
        </td></tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td></tr>
  </table>
</body>
</html>`;
}

export function emailDoCodigo(
  codigo: string,
  validadeMinutos: number,
): EmailContaConteudo {
  const instrucao = 'Use o código abaixo na tela de verificação do EloPro.';
  const validade = `O código vale por ${validadeMinutos} minutos.`;
  const seguranca =
    'Se você não solicitou a verificação, ignore esta mensagem.';
  return {
    subject: 'Seu código de verificação do EloPro',
    textContent: `${instrucao}\n\nSeu código: ${codigo}\n\n${validade}\n${seguranca}\n\nEquipe EloPro`,
    htmlContent: layout(
      'Confirme seu e-mail',
      `Seu código de verificação vale por ${validadeMinutos} minutos.`,
      `
      <p style="margin:0 0 18px;">${instrucao}</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
        <tr><td align="center" bgcolor="#eaf2ff"
          style="padding:16px 8px;border:1px solid #d0defa;border-radius:9px;color:#1244b5;font:700 32px/1.25 'Courier New',monospace;letter-spacing:5px;">
          ${codigo}
        </td></tr>
      </table>
      <p style="margin:12px 0 18px;">${validade}</p>
      <p style="margin:0;color:#385574;font-size:14px;">${seguranca}</p>`,
    ),
  };
}

export function emailDeConfirmacao(): EmailContaConteudo {
  const titulo = 'Seu e-mail foi confirmado!';
  const mensagem =
    'Parabéns! Seu endereço foi verificado com sucesso. Você já pode enviar candidaturas pelo EloPro.';
  const proximoPasso =
    'Para acompanhar seus processos seletivos, abra a área Minhas candidaturas.';
  return {
    subject: 'Seu e-mail foi confirmado no EloPro',
    textContent: `${titulo}\n\n${mensagem}\n\n${proximoPasso}\n\nEquipe EloPro`,
    htmlContent: layout(
      titulo,
      'Seu endereço foi verificado. Você já pode enviar candidaturas no EloPro.',
      `
      <p style="margin:0 0 16px;">${mensagem}</p>
      <p style="margin:0;padding:12px 14px;border-left:3px solid #0e8a80;background-color:#eef9f7;color:#153e41;">
        ${proximoPasso}
      </p>`,
    ),
  };
}

export function emailDeRecuperacao(url: string): EmailContaConteudo {
  const titulo = 'Redefina sua senha do EloPro';
  const instrucao = 'Recebemos um pedido para redefinir a senha da sua conta.';
  const validade = 'O link vale por 30 minutos e pode ser usado uma vez.';
  const aviso =
    'Se você não solicitou a troca, ignore este e-mail. Sua senha continuará a mesma.';
  return {
    subject: titulo,
    textContent: `${instrucao}\n\nDefinir nova senha: ${url}\n\n${validade}\n\n${aviso}\n\nEquipe EloPro`,
    htmlContent: layout(
      titulo,
      validade,
      `
      <p style="margin:0 0 16px;">${instrucao}</p>
      <p style="margin:0 0 18px;">
        <a href="${url}" style="display:inline-block;padding:12px 18px;border-radius:7px;background-color:#2455d6;color:white;font-weight:700;text-decoration:none;">Definir nova senha</a>
      </p>
      <p style="margin:0 0 10px;">${validade}</p>
      <p style="margin:0;color:#385574;font-size:14px;">${aviso}</p>`,
    ),
  };
}
