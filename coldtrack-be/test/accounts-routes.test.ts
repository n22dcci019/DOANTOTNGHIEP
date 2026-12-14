import 'reflect-metadata';
import { describe, expect, it } from '@jest/globals';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, MODULE_METADATA, PATH_METADATA } from '@nestjs/common/constants.js';
import { AccountsModule } from '../apps/api/src/accounts/accounts.module.js';

describe('account HTTP surface without external services', () => {
  it('registers only the current profile and account-management operations', () => {
    const [controller] = Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, AccountsModule) as { prototype: object }[];
    const prototype = controller.prototype;
    const routes = Object.getOwnPropertyNames(prototype).filter(name => name !== 'constructor').map(name => {
      const handler = Object.getOwnPropertyDescriptor(prototype, name)!.value;
      return `${RequestMethod[Reflect.getMetadata(METHOD_METADATA, handler)]} ${Reflect.getMetadata(PATH_METADATA, handler)}`;
    });
    expect(routes.sort()).toEqual([
      'GET me', 'PATCH me', 'POST accounts',
      'POST accounts/:userId/activate', 'POST accounts/:userId/suspend',
    ]);
  });
});
