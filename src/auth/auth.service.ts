import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { User, UserRole } from '../users/user.entity';
import { Lawyer } from '../lawyers/lawyer.entity';
import { LoginDto, RegisterDto, UpdateUserRoleDto } from './auth.dto';

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Lawyer) private readonly lawyers: Repository<Lawyer>,
    private readonly jwt: JwtService,
  ) {}

  async onModuleInit() {
    await this.seedDefaultUsers();
  }

  private async seedDefaultUsers() {
    const seeds = [
      { name: 'Klien Contoh', email: 'client@hukumin.id', password: 'client123', role: 'client' as const },
      { name: 'Pengacara Contoh', email: 'lawyer@hukumin.id', password: 'lawyer123', role: 'lawyer' as const },
      { name: 'Admin Contoh', email: 'admin@hukumin.id', password: 'admin123', role: 'admin' as const },
    ];
    for (const s of seeds) {
      const exists = await this.users.findOne({ where: { email: s.email } });
      if (exists) continue;
      await this.users.save(
        this.users.create({
          name: s.name,
          email: s.email,
          passwordHash: await bcrypt.hash(s.password, 10),
          role: s.role,
        }),
      );
      this.logger.log(`Seed user created: ${s.email} (${s.role})`);
    }
  }

  private publicUser(u: User) {
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      photoUrl: u.photoUrl ?? null,
      phone: u.phone ?? null,
      bio: u.bio ?? null,
      city: u.city ?? null,
      birthDate: u.birthDate ?? null,
      createdAt: u.createdAt,
      updatedAt: u.updatedAt,
    };
  }

  private async tokenFor(u: User) {
    return { accessToken: await this.jwt.signAsync({ sub: u.id, email: u.email, role: u.role }), user: this.publicUser(u) };
  }

  async register(dto: RegisterDto) {
    if (await this.users.findOne({ where: { email: dto.email } })) {
      throw new ConflictException('Email sudah terdaftar');
    }
    const user = await this.users.save(
      this.users.create({
        name: dto.name.trim(),
        email: dto.email,
        passwordHash: await bcrypt.hash(dto.password, 10),
        role: dto.role ?? 'client',
      }),
    );
    return this.tokenFor(user);
  }

  async login(dto: LoginDto) {
    const user = await this.users.findOne({ where: { email: dto.email } });
    // Pesan sama untuk email/password salah agar tidak membocorkan akun yang terdaftar.
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Email atau password salah');
    }
    return this.tokenFor(user);
  }

  async me(id: string) {
    const user = await this.users.findOne({ where: { id } });
    if (!user) throw new NotFoundException('Pengguna tidak ditemukan');
    return this.publicUser(user);
  }

  async getAllUsers() {
    const users = await this.users.find({ order: { createdAt: 'DESC' } });
    return users.map((u) => this.publicUser(u));
  }

  async updateUserRole(id: string, dto: UpdateUserRoleDto) {
    const user = await this.users.findOne({ where: { id } });
    if (!user) throw new NotFoundException('Pengguna tidak ditemukan');
    if (dto.name !== undefined) user.name = dto.name.trim();
    if (dto.role !== undefined) user.role = dto.role as UserRole;
    if (dto.photoUrl !== undefined) user.photoUrl = dto.photoUrl?.trim() || null;
    if (dto.phone !== undefined) user.phone = dto.phone?.trim() || null;
    const saved = await this.users.save(user);
    await this.syncLawyerName(saved.id, saved.name);
    return this.publicUser(saved);
  }

  async deleteUser(id: string) {
    const user = await this.users.findOne({ where: { id } });
    if (!user) throw new NotFoundException('Pengguna tidak ditemukan');
    await this.users.remove(user);
    return { id };
  }

  async updateMyProfile(id: string, dto: UpdateUserRoleDto) {
    const user = await this.users.findOne({ where: { id } });
    if (!user) throw new NotFoundException('Pengguna tidak ditemukan');
    if (dto.name !== undefined && dto.name.trim()) user.name = dto.name.trim();
    if (dto.photoUrl !== undefined) user.photoUrl = dto.photoUrl?.trim() || null;
    if (dto.phone !== undefined) user.phone = dto.phone?.trim() || null;
    if (dto.bio !== undefined) user.bio = dto.bio?.trim() || null;
    if (dto.city !== undefined) user.city = dto.city?.trim() || null;
    if (dto.birthDate !== undefined) user.birthDate = dto.birthDate?.trim() || null;
    await this.users.save(user);
    await this.syncLawyerName(user.id, user.name);
    return this.publicUser(user);
  }

  /** Samakan nama pada profil pengacara bila akun tersebut punya profil lawyer. */
  private async syncLawyerName(userId: string, name: string) {
    const profile = await this.lawyers.findOne({ where: { userId } });
    if (!profile || profile.name === name) return;
    profile.name = name;
    await this.lawyers.save(profile);
  }
}
