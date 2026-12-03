import { Body, Controller, Post } from '@nestjs/common';
import { AiChatRequestDto } from './dto/ai.dto';
import { AiService } from './ai.service';

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('chat')
  async chat(@Body() dto: AiChatRequestDto) {
    return {
      success: true,
      data: await this.aiService.chat(dto),
      timestamp: new Date().toISOString(),
    };
  }
}

