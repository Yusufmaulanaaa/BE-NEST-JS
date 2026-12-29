import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Lawyer, Review } from './lawyer.entity';
import { LawyersController } from './lawyers.controller';
import { LawyersService } from './lawyers.service';
import { RolesGuard } from '../common/roles.guard';

@Module({
  imports: [TypeOrmModule.forFeature([Lawyer, Review])],
  controllers: [LawyersController],
  providers: [LawyersService, RolesGuard],
  exports: [LawyersService],
})
export class LawyersModule {}
