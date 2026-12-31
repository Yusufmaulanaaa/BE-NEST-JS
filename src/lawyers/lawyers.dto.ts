import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class LawyerQueryDto {
  @IsOptional() @IsString() @MaxLength(60) q?: string;
  @IsOptional() @IsString() @MaxLength(60) specialty?: string;
  @IsOptional() @IsString() @MaxLength(60) city?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(5) minRating?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) maxPrice?: number;
  @IsOptional() @IsIn(['rating', 'price', 'experience']) sort?: 'rating' | 'price' | 'experience';
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) limit?: number;
}

export class CreateReviewDto {
  @Type(() => Number) @IsInt() @Min(1) @Max(5) rating: number;
  @IsOptional() @IsString() @MaxLength(500) comment?: string;
}

/** Data yang boleh diubah lawyer untuk profilnya sendiri. */
export class UpdateLawyerProfileDto {
  @IsOptional() @IsString() @MaxLength(100) name?: string;
  @IsOptional() @IsString() @MaxLength(80) specialty?: string;
  @IsOptional() @IsString() @MaxLength(80) city?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(1000000) pricePerHour?: number;
  @IsOptional() @IsString() @MaxLength(2000) about?: string;
  @IsOptional() @IsString() @MaxLength(500) photoUrl?: string;
  @IsOptional() @IsString() @MaxLength(200) education?: string;
  @IsOptional() @IsString() @MaxLength(200) certification?: string;
  @IsOptional() @IsString() @MaxLength(300) languages?: string;
  @IsOptional() @IsString() @MaxLength(300) consultationModes?: string;
}

/** Admin verifikasi pengacara. */
export class VerifyLawyerDto {
  @IsOptional() @IsBoolean() verified?: boolean;
}
