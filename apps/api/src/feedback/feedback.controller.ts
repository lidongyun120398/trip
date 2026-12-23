import { Body, Controller, Delete, Param, Post, Req, UseGuards } from '@nestjs/common';
import { RequestWithUser } from '../auth/auth.types';
import { AdminGuard } from '../auth/guards/admin.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreateExperienceDto, RateItemDto } from './feedback.dto';
import { FeedbackService } from './feedback.service';

@Controller()
export class FeedbackController {
  constructor(private readonly feedback: FeedbackService) {}

  @Post('items/:itemId/rating')
  @UseGuards(JwtAuthGuard)
  rating(@Param('itemId') itemId: string, @Body() dto: RateItemDto, @Req() request: RequestWithUser) {
    return this.feedback.rate(itemId, dto, request.user!);
  }

  @Post('items/:itemId/experiences')
  @UseGuards(JwtAuthGuard, AdminGuard)
  experience(@Param('itemId') itemId: string, @Body() dto: CreateExperienceDto, @Req() request: RequestWithUser) {
    return this.feedback.experience(itemId, dto, request.user!);
  }

  @Delete('admin/feedback/:feedbackId')
  @UseGuards(JwtAuthGuard, AdminGuard)
  remove(@Param('feedbackId') id: string) { return this.feedback.remove(id); }
}
