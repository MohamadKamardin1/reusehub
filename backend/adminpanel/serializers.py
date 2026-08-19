"""Serializers for the adminpanel API (Prompt 16).

The admin surface is API-driven for the mobile admin experience. Serializers
here shape the dashboard aggregation output and moderation views without
creating any new core models.
"""

from rest_framework import serializers

from accounts.models import Profile, User
from catalog.models import Category, Product


class ProfileAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = Profile
        fields = [
            "full_name",
            "profile_picture",
            "phone_number",
            "address",
            "account_status",
            "created_at",
        ]
        read_only_fields = fields


class UserAdminSerializer(serializers.ModelSerializer):
    profile = ProfileAdminSerializer(read_only=True)
    is_suspended = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "username",
            "is_staff",
            "is_superuser",
            "is_active",
            "date_joined",
            "is_suspended",
            "profile",
        ]
        read_only_fields = fields

    def get_is_suspended(self, obj) -> bool:
        return obj.profile.account_status == Profile.AccountStatus.SUSPENDED


class UserAdminDetailSerializer(UserAdminSerializer):
    """User detail: base fields plus aggregated activity summary."""

    product_count = serializers.IntegerField(read_only=True)
    order_count = serializers.IntegerField(read_only=True)
    sold_count = serializers.IntegerField(read_only=True)
    wallet_balance = serializers.DecimalField(
        max_digits=12, decimal_places=2, read_only=True
    )

    class Meta(UserAdminSerializer.Meta):
        fields = UserAdminSerializer.Meta.fields + [
            "product_count",
            "order_count",
            "sold_count",
            "wallet_balance",
        ]


class ProductAdminSerializer(serializers.ModelSerializer):
    seller = serializers.SerializerMethodField()
    category_name = serializers.CharField(source="category.name", read_only=True, default=None)
    image_url = serializers.SerializerMethodField()
    review_count = serializers.IntegerField(read_only=True)
    average_rating = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id",
            "name",
            "price",
            "condition",
            "quantity",
            "status",
            "location",
            "seller",
            "category",
            "category_name",
            "image_url",
            "review_count",
            "average_rating",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_seller(self, obj) -> dict:
        seller = obj.seller
        profile = getattr(seller, "profile", None)
        return {
            "id": seller.pk,
            "email": seller.email,
            "full_name": profile.full_name if profile and profile.full_name else seller.email,
        }

    def get_image_url(self, obj):
        request = self.context.get("request")
        images = list(obj.images.all())
        if not images:
            return None
        chosen = next((img for img in images if img.is_primary), None) or images[0]
        url = chosen.image.url
        return request.build_absolute_uri(url) if request else url

    def get_average_rating(self, obj):
        value = getattr(obj, "avg_rating", None)
        return round(float(value), 1) if value is not None else None


class ProductRemoveSerializer(serializers.Serializer):
    """Body for ``POST /api/admin/products/{id}/remove/``.

    ``reason`` is required (fed to the Prompt 17 audit log).
    """

    reason = serializers.CharField(max_length=500)

    def validate_reason(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("A reason is required for removal.")
        return value


class CategoryAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "name", "slug", "parent", "is_active"]
        read_only_fields = ["id"]
        extra_kwargs = {"slug": {"required": False}}

    def validate(self, attrs):
        if not attrs.get("slug") and attrs.get("name"):
            from django.utils.text import slugify

            attrs["slug"] = slugify(attrs["name"])
        return attrs
