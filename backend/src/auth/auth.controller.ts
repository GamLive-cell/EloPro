import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, Public, SignInService } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import {
  CadastroDto,
  ConfirmarEmailDto,
  LoginDto,
  RecuperarSenhaDto,
  RedefinirSenhaDto,
} from './auth.dto';
import type { ContaAtual } from './conta';
import { ContaPolicy } from './conta.policy';
import { EmailVerificacaoService } from './email-verificacao.service';
import { ContasService } from './contas.service';
import { RecuperacaoSenhaService } from './recuperacao-senha.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly contas: ContasService,
    private readonly signIn: SignInService,
    private readonly verificacao: EmailVerificacaoService,
    private readonly recuperacao: RecuperacaoSenhaService,
  ) {}

  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Header('Cache-Control', 'no-store')
  @Post('cadastro')
  cadastrar(@Body() dto: CadastroDto) {
    return this.contas.cadastrar(dto);
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Header('Cache-Control', 'no-store')
  @HttpCode(HttpStatus.OK)
  @Post('login')
  async entrar(@Body() dto: LoginDto) {
    const login = await this.contas.validarSenha(dto);
    if (!login) throw new UnauthorizedException('E-mail ou senha inválidos');
    await this.signIn.signIn(login.conta.id, {
      method: 'password',
      metadata: { versaoSenha: login.versaoSenha },
    });
    return login.conta;
  }

  @Can(ContaPolicy, 'autenticada')
  @Header('Cache-Control', 'no-store')
  @Get('me')
  conta(@CurrentUser() conta: ContaAtual) {
    return conta;
  }

  @Can(ContaPolicy, 'engenheiro')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 600_000 } })
  @Header('Cache-Control', 'no-store')
  @HttpCode(HttpStatus.OK)
  @Post('email/codigo')
  enviarCodigo(@CurrentUser() conta: ContaAtual) {
    return this.verificacao.enviar(conta);
  }

  @Can(ContaPolicy, 'engenheiro')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Header('Cache-Control', 'no-store')
  @HttpCode(HttpStatus.OK)
  @Post('email/confirmar')
  confirmarEmail(
    @CurrentUser() conta: ContaAtual,
    @Body() dto: ConfirmarEmailDto,
  ) {
    return this.verificacao.confirmar(conta, dto.codigo);
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 900_000 } })
  @Header('Cache-Control', 'no-store')
  @HttpCode(HttpStatus.ACCEPTED)
  @Post('senha/recuperar')
  solicitarRecuperacao(@Body() dto: RecuperarSenhaDto): void {
    this.recuperacao.solicitar(dto.email);
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Header('Cache-Control', 'no-store')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('senha/redefinir')
  redefinirSenha(@Body() dto: RedefinirSenhaDto): Promise<void> {
    return this.recuperacao.redefinir(dto.token, dto.senha);
  }

  @Can(ContaPolicy, 'autenticada')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('logout')
  async sair(): Promise<void> {
    await this.signIn.signOut();
  }
}
