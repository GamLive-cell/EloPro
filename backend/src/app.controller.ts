import { Controller, Get, Header } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { AppService } from './app.service';

@Controller()
@Public()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('health')
  @Header('Cache-Control', 'no-store')
  checkHealth() {
    return this.appService.checkHealth();
  }
}
