import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { RequestWithUser } from '../auth/auth.types';
import { EditGuard } from '../auth/guards/edit.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreateItemDto, UpdateItemDto } from './guides.dto';
import { GuidesService } from './guides.service';

@Controller()
export class GuidesController {
  constructor(private readonly guides: GuidesService) {}

  @Get('map/cities')
  async cities() { return { data: await this.guides.citiesWithGuides() }; }

  @Get('guides/:slug')
  getGuide(@Param('slug') slug: string) { return this.guides.getBySlug(slug); }

  @Get('guides/:slug/items')
  listItems(@Param('slug') slug: string) { return this.guides.listItems(slug); }

  @Get('guides/:slug/items/:itemId')
  getItem(@Param('slug') slug: string, @Param('itemId') itemId: string) {
    return this.guides.getItem(slug, itemId);
  }

  @Post('guides/:slug/items')
  @UseGuards(JwtAuthGuard, EditGuard)
  createItem(@Param('slug') slug: string, @Body() dto: CreateItemDto, @Req() request: RequestWithUser) {
    return this.guides.createItem(slug, dto, request.user!);
  }

  @Patch('guides/:slug/items/:itemId')
  @UseGuards(JwtAuthGuard, EditGuard)
  updateItem(
    @Param('slug') slug: string,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateItemDto,
    @Req() request: RequestWithUser
  ) {
    return this.guides.updateItem(slug, itemId, dto, request.user!);
  }
}
