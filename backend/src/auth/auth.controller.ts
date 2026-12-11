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
import { CadastroDto, LoginDto } from './auth.dto';
import type { ContaAtual } from './conta';
import { ContaPolicy } from './conta.policy';
import { ContasService } from './contas.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly contas: ContasService,
    private readonly signIn: SignInService,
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
    const conta = await this.contas.validarSenha(dto);
    if (!conta) throw new UnauthorizedException('E-mail ou senha inválidos');
    await this.signIn.signIn(conta.id, { method: 'password' });
    return conta;
  }

  @Can(ContaPolicy, 'autenticada')
  @Header('Cache-Control', 'no-store')
  @Get('me')
  conta(@CurrentUser() conta: ContaAtual) {
    return conta;
  }

  @Can(ContaPolicy, 'autenticada')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('logout')
  async sair(): Promise<void> {
    await this.signIn.signOut();
  }
}
