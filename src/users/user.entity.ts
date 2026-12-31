import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

export type UserRole = 'client' | 'lawyer' | 'admin';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() name: string;
  @Column({ unique: true }) email: string;
  @Column() passwordHash: string;
  @Column({ default: 'client' })
  role: UserRole = 'client';
  @Column({ type: 'text', nullable: true }) photoUrl?: string | null;
  @Column({ type: 'text', nullable: true }) phone?: string | null;
  @Column({ type: 'text', nullable: true }) bio?: string | null;
  @Column({ type: 'text', nullable: true }) city?: string | null;
  @Column({ type: 'text', nullable: true }) birthDate?: string | null; // 'YYYY-MM-DD'
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}