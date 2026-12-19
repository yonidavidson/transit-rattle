"""Deny network access to the Linux speech process, including library telemetry."""
import ctypes as ct
import errno
import socket


def disable_network():
    sc = ct.CDLL("libseccomp.so.2")
    sc.seccomp_init.argtypes = [ct.c_uint32]
    sc.seccomp_init.restype = ct.c_void_p
    sc.seccomp_syscall_resolve_name.argtypes = [ct.c_char_p]
    sc.seccomp_rule_add.argtypes = [ct.c_void_p, ct.c_uint32, ct.c_int, ct.c_uint]
    sc.seccomp_load.argtypes = [ct.c_void_p]
    sc.seccomp_release.argtypes = [ct.c_void_p]
    ctx = sc.seccomp_init(0x7FFF0000)  # SCMP_ACT_ALLOW
    if not ctx:
        raise RuntimeError("Could not allocate filter")
    try:
        deny = 0x00050000 | errno.EPERM
        for call in (b"socket", b"connect", b"sendto", b"sendmsg", b"sendmmsg",
                     b"io_uring_setup", b"io_uring_enter"):
            nr = sc.seccomp_syscall_resolve_name(call)
            if nr < 0 or sc.seccomp_rule_add(ctx, deny, nr, 0):
                raise RuntimeError(f"Could not block {call!r}")
        if sc.seccomp_load(ctx):
            raise RuntimeError("Could not load network filter")
    finally:
        sc.seccomp_release(ctx)
    for family in (socket.AF_INET, socket.AF_INET6):
        try:
            socket.socket(family).close()
        except PermissionError:
            continue
        raise RuntimeError("Network isolation check failed")
