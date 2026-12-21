import {
    Injectable,
    SetMetadata,
    UnauthorizedException,
} from '@nestjs/common';

import type {
    CanActivate,
    ExecutionContext,
} from '@nestjs/common';

import { APP_GUARD, Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';

import type { UserRole } from '../generated/prisma/enums';

export const Public = () =>
    SetMetadata('isPublic', true);

export const Roles = (...roles: UserRole[]) =>
    SetMetadata('roles', roles);

type SessionUser = {
    sub: string;
    role: UserRole;
    regionalCode: string;
};

type TokenPayload = SessionUser & {
    exp: number;
};

export type AuthRequest = {
    headers: {
        authorization?: string;
    };
    user?: SessionUser;
};

@Injectable()
export class AuthGuard implements CanActivate {
    constructor(
        private readonly reflector: Reflector,
        private readonly jwt: JwtService,
    ) { }

    async canActivate(
        context: ExecutionContext,
    ): Promise<boolean> {
        if (
            this.reflector.get<boolean>(
                'isPublic',
                context.getHandler(),
            )
        ) {
            return true;
        }

        const req = context
            .switchToHttp()
            .getRequest<AuthRequest>();

        const token = /^Bearer +(\S+)$/i.exec(
            req.headers.authorization ?? '',
        )?.[1];

        if (!token) {
            throw new UnauthorizedException();
        }

        let payload: TokenPayload;

        try {
            payload = await this.jwt.verifyAsync<TokenPayload>(
                token,
            );
        } catch {
            throw new UnauthorizedException();
        }

        const { sub, role, regionalCode, exp } = payload;

        if (
            typeof sub !== 'string' ||
            !sub.trim() ||
            typeof regionalCode !== 'string' ||
            !regionalCode.trim() ||
            !Number.isInteger(exp) ||
            (role !== 'AUDITOR' && role !== 'READER')
        ) {
            throw new UnauthorizedException();
        }

        req.user = { sub, role, regionalCode };

        return true;
    }
}

@Injectable()
export class RolesGuard implements CanActivate {
    constructor(
        private readonly reflector: Reflector,
    ) { }

    canActivate(context: ExecutionContext): boolean {
        const roles =
            this.reflector.getAllAndOverride<UserRole[]>(
                'roles',
                [
                    context.getHandler(),
                    context.getClass(),
                ],
            );

        if (!roles) return true;

        const { user } = context
            .switchToHttp()
            .getRequest<AuthRequest>();

        return !!user && roles.includes(user.role);
    }
}

export const accessGuards = [
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
];