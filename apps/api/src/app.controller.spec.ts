import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  it('identifica a API sem expor dados do ambiente', () => {
    const controller = new AppController(new AppService());
    expect(controller.status()).toEqual({
      service: 'contract-audit',
      status: 'ok',
    });
  });
});
