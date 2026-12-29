import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, JwtAuthGuard } from '../common/auth';
import { RolesGuard, Roles } from '../common/roles.guard';
import { CreateReviewDto, LawyerQueryDto, UpdateLawyerProfileDto, VerifyLawyerDto } from './lawyers.dto';
import { LawyersService } from './lawyers.service';
import { AuthService } from '../auth/auth.service';

@ApiTags('lawyers')
@Controller('lawyers')
export class LawyersController {
  constructor(
    private readonly lawyers: LawyersService,
    private readonly auth: AuthService,
  ) {}

  @Get()
  search(@Query() query: LawyerQueryDto) {
    return this.lawyers.search(query);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('lawyer')
  @Get('me')
  async me(@CurrentUser() user: AuthUser) {
    const me = await this.auth.me(user.id);
    return this.lawyers.getOrCreateProfile(user.id, me.name);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.lawyers.findOne(id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post(':id/reviews')
  async review(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateReviewDto,
  ) {
    const me = await this.auth.me(user.id);
    return this.lawyers.addReview(id, { id: me.id, name: me.name }, dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('lawyer')
  @Patch('me')
  async updateMyProfile(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateLawyerProfileDto,
  ) {
    return this.lawyers.updateProfile(user.id, dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Patch(':id/verify')
  async verifyLawyer(
    @Param('id') id: string,
    @Body() dto: VerifyLawyerDto,
  ) {
    return this.lawyers.verifyLawyer(id, dto.verified ?? true);
  }
}
