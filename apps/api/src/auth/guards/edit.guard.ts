import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { RequestWithUser } from '../auth.types';

@Injectable()
export class EditGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    if (!request.user?.effectivePermissions.edit) throw new ForbiddenException('需要攻略编辑权限');
    return true;
  }
}
