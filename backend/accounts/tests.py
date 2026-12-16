"""Authentication API tests."""
from rest_framework.test import APITestCase
from rest_framework import status
from .models import User


class AuthenticationTests(APITestCase):
    def test_student_can_register_and_receive_jwt_tokens(self):
        response = self.client.post("/api/auth/register", {
            "email": "new.student@example.test",
            "password": "StrongPass123!",
            "role": "student",
        }, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)
        self.assertEqual(response.data["user"]["role"], "student")
        self.assertTrue(User.objects.filter(email="new.student@example.test").exists())

    def test_duplicate_email_is_rejected_cleanly(self):
        User.objects.create_user(email="existing@example.test", password="StrongPass123!")
        response = self.client.post("/api/auth/register", {
            "email": "EXISTING@example.test", "password": "AnotherStrong123!", "role": "student"
        }, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["code"], "validation_error")

    def test_registered_user_can_log_in(self):
        User.objects.create_user(email="login@example.test", password="StrongPass123!")
        response = self.client.post("/api/auth/login", {
            "email": "login@example.test", "password": "StrongPass123!"
        }, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)
