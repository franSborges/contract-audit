import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  Res,
  StreamableFile,
  UnauthorizedException,
} from '@nestjs/common';
import type { ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { Roles } from '../auth/access.guards';
import type { AuthRequest } from '../auth/access.guards';
import { AskDto, DecisionDto } from './requests';
import { ExceptionsService } from './exceptions.service';
import { answerQuestion, composeDraft, streamDraft } from './assistant';

function session(req: AuthRequest) {
  if (!req.user?.regionalCode || !req.user.sub)
    throw new UnauthorizedException();
  return req.user;
}

@Controller()
export class ExceptionsController {
  constructor(private readonly exceptions: ExceptionsService) { }

  @Get('exceptions')
  @Header('Cache-Control', 'private, no-store')
  list(@Req() req: AuthRequest) {
    return this.exceptions.list(session(req).regionalCode);
  }

  @Get('exceptions/:id')
  @Header('Cache-Control', 'private, no-store')
  detail(@Req() req: AuthRequest, @Param('id') id: string) {
    return this.exceptions.detail(session(req).regionalCode, id);
  }

  @Get('contracts/:id/timeline')
  @Header('Cache-Control', 'private, no-store')
  timeline(
    @Req() req: AuthRequest,
    @Param('id') id: string,
    @Query() query: { measurementId: string },
  ) {
    return this.exceptions.timeline(
      session(req).regionalCode,
      id,
      query.measurementId,
    );
  }

  @Post('exceptions/:id/decisions')
  @Roles('AUDITOR')
  decide(
    @Req() req: AuthRequest,
    @Param('id') id: string,
    @Body() body: DecisionDto,
  ) {
    return this.exceptions.decide(session(req), id, body);
  }

  @Post('contracts/:id/ask')
  @HttpCode(200)
  async ask(
    @Req() req: AuthRequest,
    @Param('id') id: string,
    @Body() body: AskDto,
  ) {
    const context = await this.exceptions.forQuestion(
      session(req).regionalCode,
      id,
      body.measurementId,
    );
    return answerQuestion(context, body.question);
  }

  @Get('exceptions/:id/draft')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Accel-Buffering', 'no')
  async draft(
    @Req() req: AuthRequest,
    @Param('id') id: string,
    @Res({ passthrough: true }) res: ServerResponse,
  ) {
    const cancel = new AbortController();
    res.once('close', () => cancel.abort());
    const detail = await this.exceptions.detail(session(req).regionalCode, id);
    const text = await composeDraft(detail, cancel.signal);
    const stream = Readable.from(streamDraft(text, cancel.signal));
    return new StreamableFile(stream, { type: 'text/plain; charset=utf-8' });
  }
}
