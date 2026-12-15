import { Controller, Get } from "@nestjs/common";
import { UsersService } from "./users.service";

// TODO(auth): guard with the admin role once the auth module exists.
@Controller("admin/users")
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list() {
    return this.users.list();
  }
}
