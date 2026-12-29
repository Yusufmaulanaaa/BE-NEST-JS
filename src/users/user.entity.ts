import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

export type UserRole = 'client' | 'lawyer' | 'admin';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() name: string;
  @Column({ unique: true }) email: string;
  @Column() passwordHash: string;
  @Column({
    type: 'enum',
    enum: ['client', 'lawyer', 'admin'],
    default: 'client',
  })
  role: UserRole;
  @CreateDateColumn() createdAt: Date;
}
