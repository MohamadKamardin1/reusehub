"""Custom user + profile models.

Identifier strategy (documented decision):

- ``email`` is the *primary* login identifier — it is unique and is the
  ``USERNAME_FIELD`` for Django auth/SimpleJWT.
- ``phone_number`` lives on :class:`Profile` — it is optional but, when
  provided, must be unique across users (usable as a secondary identifier
  later).
- ``username`` is retained for Django admin / legacy compatibility only; it is
  not exposed via the API and is auto-derived from the email on creation.

Role model: there is intentionally NO buyer/seller role on the User or
Profile. Every account is created with identical, full buy+sell capability
(Prompt 02 mandate). If a role split is ever needed, it should be modeled
explicitly and added to the profile then — never smuggled in as a free-text
or enum field now.
"""

from django.contrib.auth.base_user import BaseUserManager
from django.contrib.auth.models import AbstractUser
from django.db import models


class UserManager(BaseUserManager):
    """Manager keyed on email (the ``USERNAME_FIELD``)."""

    use_in_migrations = True

    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("Users must have an email address.")
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        if extra_fields.get("is_staff") is not True:
            raise ValueError("Superuser must have is_staff=True.")
        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Superuser must have is_superuser=True.")
        return self.create_user(email, password, **extra_fields)


class User(AbstractUser):
    """ReuseHub user, identified by a unique, case-insensitive email."""

    email = models.EmailField(
        "email address",
        unique=True,
        db_index=True,
        error_messages={"unique": "A user with that email already exists."},
    )

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []

    objects = UserManager()

    class Meta:
        verbose_name = "user"
        verbose_name_plural = "users"

    def __str__(self):
        return self.email

    def save(self, *args, **kwargs):
        # ``username`` is kept only for Django admin/legacy compat; derive it
        # from the email so callers never need to provide it.
        if not self.username:
            self.username = self.email[:150]
        super().save(*args, **kwargs)


class Profile(models.Model):
    """Extended profile data for a user.

    ``account_status`` gates authentication: users whose status is not
    ``ACTIVE`` are rejected at login.
    """

    class AccountStatus(models.TextChoices):
        ACTIVE = "ACTIVE", "Active"
        SUSPENDED = "SUSPENDED", "Suspended"

    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name="profile",
    )
    full_name = models.CharField(max_length=150, blank=True)
    profile_picture = models.ImageField(
        upload_to="profiles/",
        blank=True,
        null=True,
    )
    address = models.TextField(blank=True)
    account_status = models.CharField(
        max_length=20,
        choices=AccountStatus.choices,
        default=AccountStatus.ACTIVE,
    )
    phone_number = models.CharField(
        max_length=20,
        unique=True,
        null=True,
        blank=True,
        error_messages={"unique": "A user with that phone number already exists."},
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "profile"
        verbose_name_plural = "profiles"

    def __str__(self):
        return f"{self.full_name or self.user.email}"
